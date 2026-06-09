# Auditoría — Game Engine

**Fecha:** 2026-06-08
**Rama:** `feature/re-build-engine`
**Alcance:** todo `BE/src/main/java/.../game/engine/` (153 clases) + `BE/src/test/java/.../game/engine/` (32 tests)

---

## Veredicto ejecutivo

**El motor está sano y coordinado.** No se encontraron bugs críticos, código muerto, ni implementaciones duplicadas. La arquitectura hexagonal se respeta, los registries validan exhaustividad al boot, la cadena de pipeline está ordenada correctamente y la máquina de estados cierra todos los caminos.

**Hallazgos relevantes:** 4 violaciones de la regla POJO (intencionales como adapters, pero contradicen la regla escrita), 2 TODOs funcionales menores, brecha de tests unitarios en handlers de carta XY1, y 2 *code smells* de bajo impacto (fallback silencioso en `buildStateByName`, recovery silencioso en persistencia de deadlines).

**Decisión recomendada:** *ship as-is*, abrir tickets de seguimiento para los puntos de §2 y §6.

---

## 1. Estructura inventariada

| Paquete | Clases | Tests |
|---|---|---|
| root (`GameEngine`, `GameContext`, `GameAction`, …) | 8 | 4 |
| `pipeline/` + `pipeline/handlers/` | 11 (1 pipeline + 10 handlers) | 2 |
| `cards/` (base + context + importer) | 8 | 3 |
| `cards/xy1/` | 38 handlers + base | 1 (suite agrupada) |
| `service/` | 6 | 5 |
| `service/strategy/` | 25 strategies + registry + enum + ctx | 1 |
| `state/` | 1 interface + 8 estados + AbstractEmptyState | 8 |
| `bot/` | 7 | 1 |
| `model/` (+ `energy/`) | 18 | 3 |
| `observer/` | 4 | 2 |
| `port/` | 5 interfaces | — |
| `jobs/` | 2 | — |
| **Total** | **~153** | **32** |

---

## 2. Violaciones de la regla POJO (Spring fuera de `GameEngine`)

Memoria del proyecto: *"ninguna clase de `game/engine/` usa Spring; solo `GameEngine` es `@Service`"*.

Grep en `game/engine/`:

| Archivo | Anotación | ¿Justificada? |
|---|---|---|
| [GameEngine.java:48](BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/GameEngine.java:48) | `@Service` | ✅ Único permitido |
| [observer/GameEventPublisher.java:20](BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/observer/GameEventPublisher.java:20) | `@Component` | ⚠️ Adapter de `EventPublisherPort` — debería vivir fuera del paquete `engine/` (en `adapter/` o `infrastructure/`). |
| [observer/GameLogEventListener.java:22](BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/observer/GameLogEventListener.java:22) | `@Component`, `@Async`, `@TransactionalEventListener` | ⚠️ Listener de persistencia de logs — mismo argumento. |
| [observer/GameStateSnapshotListener.java:14](BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/observer/GameStateSnapshotListener.java:14) | `@Component`, `@Async`, `@EventListener` | ⚠️ Adapter de snapshot — mismo argumento. |
| [jobs/TurnTimeoutJob.java:16](BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/jobs/TurnTimeoutJob.java:16) | `@Component`, `@Scheduled` | ⚠️ Scheduler — pertenece a `infrastructure/jobs/`. |
| [jobs/SetupAbandonCleanupJob.java:24](BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/jobs/SetupAbandonCleanupJob.java:24) | `@Component`, `@Scheduled` | ⚠️ Igual. |

**Veredicto:** son adapters/jobs legítimos (no lógica de juego), pero rompen la regla escrita. Opciones:
1. Mover los 5 archivos a un paquete hermano (`game/adapter/` o `game/infrastructure/`).
2. Actualizar la memoria/regla para excluir explícitamente `observer/` y `jobs/`.

Severidad: **media** (arquitectónica, no funcional).

---

## 3. Wiring y coordinación — verificado limpio

### 3.1 Ports → implementaciones
Los 5 ports tienen impl única:
- `SnapshotRepositoryPort` → `JpaSnapshotRepository`
- `EventPublisherPort` → `GameEventPublisher`
- `MatchClosurePort` → `MatchClosureAdapter`
- `AttackEffectRepositoryPort` → impl real + `NoOpAttackEffectRepository` (fallback de seed)
- `RandomizerPort` → `SecureRandomizer`

### 3.2 `EffectStrategyRegistry`
[EffectStrategyRegistry.java:34-57](BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/service/strategy/EffectStrategyRegistry.java:34) valida en el constructor:
- No duplicados por `EffectType`.
- No `type()` nulo.
- **Exhaustividad**: para cada valor de `EffectType.values()` exige strategy registrada o lanza `IllegalStateException` al boot.

`defaultRegistry()` registra 24 strategies POJO (líneas 62-94). Esto garantiza que un nuevo `EffectType` rompe el arranque hasta tener strategy. **Patrón excelente.**

### 3.3 `CardHandlerRegistry`
33 handlers XY1 registrados desde `GameEngineConfig.xy1Handlers()`. Fallback seguro: `getHandler()` devuelve `NoOpCardHandler` para cartas no registradas.

### 3.4 `AttackPipeline` — orden de la cadena
```
1. ValidateAttackHandler
2. CalculateBaseDamageHandler
3. ApplyAttackerEffectsHandler  (PRE_DAMAGE + card handlers)
4. ApplyWeaknessHandler
5. ApplyResistanceHandler
6. ApplyDefenderEffectsHandler
7. DealDamageHandler
8. ExecuteAttackEffectHandler   (POST_DAMAGE)
9. BenchDamageHandler
10. CardEffectsPostDamageHandler
11. CheckKnockoutHandler
```
Orden coherente: validación → cálculo base → modificadores tipo → daño → efectos post → bench → KO. ✅

### 3.5 Máquina de estados
Todos los `ActionType` se enrutan a un `GameState` o son manejados globalmente por `GameEngine` (CONCEDE, REPLACE_ACTIVE_AFTER_KO, SELECT_BENCH_TARGETS). Todas las transiciones tienen punto de salida:
- `SetupState` → `AwaitFirstPlayerChoiceState` → `DrawPhaseState` → `MainPhaseState` → `AttackPhaseState`/`EndPhaseState` → `DrawPhaseState`
- `AwaitPrizeState` se interpone tras KO y vuelve a `DrawPhaseState`/`EndPhaseState`

Sin estados huérfanos ni acciones colgadas.

---

## 4. Código muerto / duplicación

**Resultado:** no se detectaron clases huérfanas ni duplicación real.

- Una sola `DamageCalculator`, una sola `AttackPipeline`, un solo `CardHandlerRegistry`, un solo `EffectStrategyRegistry`, un solo `StatusEffectManager`, un solo `VictoryConditionChecker`, un solo `KnockOutResolver`.
- Las bases comunes (`Xy1CardHandler`, `IgnoreAttackHandler`, `PreventDamageNextOpponentTurnHandler`, `XerneasXBlastHandlerBase`, `AbstractStatusEffectStrategy`, `AbstractEmptyState`) son herencia legítima, no duplicación.
- Todos los handlers XY1 son referenciados por `GameEngineConfig.xy1Handlers()`.

---

## 5. Manejo de excepciones / null-safety

Revisión de todos los `catch` y patrones defensivos:

- **Ningún catch silencioso.** Todos loguean o re-lanzan. Casos verificados: `GameEngine.java:448, 762, 789, 808, 837, 876, 1009, 1051`; `DrawPhaseState.java:133`; `AttackPhaseState.java:140-142`; `ThreadSleepBotDelay` restaura el flag de interrupción correctamente.
- `GameContext.loadContext()` usa `orElseThrow`. `ValidateAttackHandler` chequea null en attacker/defender/attack. `CardHandlerRegistry.getHandler()` retorna `NoOpCardHandler` si no encuentra.
- No se encontraron desreferencias null obvias en caminos calientes.

---

## 6. Bugs / code smells

### 6.1 TODOs funcionales (limitaciones conocidas)
- [HealOwnPokemonStrategy.java:13-14](BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/service/strategy/HealOwnPokemonStrategy.java:13): `scope=BENCH/ANY` no permite elección del jugador — hardcodea target.
- [DiscardEnergySelfStrategy.java:14](BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/service/strategy/DiscardEnergySelfStrategy.java:14): falta filtro por `energyType`.

### 6.2 Smells de bajo impacto
- **Fallback silencioso en `GameEngine.buildStateByName()`**: si un nombre de estado en snapshot está mal escrito, cae en `MainPhaseState` con un `warn`. Riesgo bajo (nombres son constantes), pero conviene `IllegalStateException` en `default`.
- **Recovery silencioso de timeout** en `persistTurnDeadline()` (líneas 745-766): traga `RuntimeException` con comentario *"never let timeout-tracking break gameplay"*. Filosofía defendible, pero si la BD falla un turno puede quedar sin deadline y nadie se entera.
- **Sobrecarga de constructores en `MainPhaseState`** (líneas 48-75): considerar builder para reducir ambigüedad.

### 6.3 Cosas verificadas como no-bugs
- Drenado de eventos antes de publicar (evita loops). ✅
- Lock por match adquirido antes de cargar contexto (consistencia). ✅
- `triggerBot=false` en re-entrada del executor del bot (evita recursión). ✅
- `resetTurnFlags()` al cambiar turno. ✅
- Fast-paths sincrónicos del bot (CHOOSE_FIRST_PLAYER, SELECT_BENCH_TARGETS, REPLACE_ACTIVE_AFTER_KO, TAKE_PRIZE) dentro del lock. ✅

---

## 7. Cobertura de tests

**Cobertura indirecta es buena** (32 tests cubren los caminos felices vía `AttackPipelineTest`, los `*StateTest`, `GameEngineTest`, `GameEngineConcedeTest`, `EffectStrategyRegistryTest`, `CardHandlersXY1Test`).

**Brechas notables**:
1. **Handlers XY1 individuales** (38 clases) → solo cubiertos por `CardHandlersXY1Test` agrupado. No hay unit tests por carta.
2. **Pipeline handlers individuales** (10 clases) → solo cubiertos por `AttackPipelineTest`. Sin tests de borde por handler.
3. **`GameSnapshotService`** → sin test dedicado.
4. **`BotActionExecutor`** → sin test (sí lo tiene `BotAgent` y `BotEasyStrategy` indirecto).
5. **`KnockOutResolver`** → sólo `KnockOutResolverExperienceTest` (un slice).
6. **`GameModelCoverageTest`** sí es real: ejecuta aserciones sobre comportamiento del board, no sólo instanciación.

Severidad: **baja-media** — los caminos críticos están cubiertos por integración; faltan unit tests para regresiones rápidas en cartas/handlers.

---

## 8. Cosas que NO son problema (chequeadas y descartadas)

- ✅ `GameContext` mutable + Lombok `@Data` — apropiado para estado de juego; no hay leaks entre matches (uno por sesión, cargado/guardado bajo lock).
- ✅ No hay estado estático mutable.
- ✅ No hay registries paralelos ni dos formas de calcular daño.
- ✅ No hay `@Disabled` ni tests vacíos.
- ✅ No hay `System.out`/`printStackTrace` en producción.

---

## 9. Recomendaciones priorizadas

### Alta
1. **Mover `observer/*` y `jobs/*` fuera de `game/engine/`** (o actualizar la regla del proyecto para excluirlos). Es la única decisión arquitectónica pendiente.

### Media
2. Endurecer `GameEngine.buildStateByName()` con `IllegalStateException` en `default` en vez de fallback a `MainPhaseState`.
3. Añadir unit tests representativos para 3-4 handlers XY1 complejos (`XerneasXBlast`, `RaichuCircleCircuit`, `MalamarMentalPanic`, `AegislashStanceChange`).
4. Implementar elección de jugador en `HealOwnPokemonStrategy` y filtro de tipo en `DiscardEnergySelfStrategy`.

### Baja
5. Considerar builder para `MainPhaseState` (cosmética).
6. Loguear `error` (no `warn`) cuando falla `persistTurnDeadline()` y emitir métrica.

---

## 10. Conclusión

El motor pasa la auditoría. La cadena de pipeline, el registro de strategies con validación de exhaustividad al boot, y la máquina de estados con cierres completos son los puntos fuertes. La única deuda arquitectónica visible es la presencia de `@Component` en `observer/` y `jobs/` — funcional pero contradice la regla POJO del proyecto. Las brechas restantes son de pulido (tests unitarios, dos TODOs, dos fallbacks silenciosos).

**Estado del motor:** ✅ *production-ready en feature/re-build-engine*.
