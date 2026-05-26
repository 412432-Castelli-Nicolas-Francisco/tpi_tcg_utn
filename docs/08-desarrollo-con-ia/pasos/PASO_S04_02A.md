---
id: PASO_S04_02A
equipo: A
bloque: 4
dep: [PASO_S03_00, PASO_S03_01, PASO_S03_02A, PASO_S03_03A, PASO_S03_04A, PASO_S03_05A, PASO_S04_01]
siguiente: PASO_S04_03
context_files:
  - CONVENCIONES.md
  - POJO_REGISTRY.md
  - PLAN_MOTOR_JUEGO_3.md
  - GLOSARIO.md
  - 03-combat.md
  - 04-win-conditions.md
  - 02-turn-flow.md
  - 06-system-logic.md
  - PATRON_CARD_HANDLER.md
  - GAME_ENGINE_DETALLES.md
  - GAME_ENGINE_DETALLES_PARTE2.md
  - PATRONES_DISENO.md
outputs:
  - BE/pom.xml
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/model/AttackRequest.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/model/AttackResult.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/cards/CardHandler.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/pipeline/AttackHandler.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/pipeline/AttackPipeline.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/pipeline/handlers/ValidateAttackHandler.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/pipeline/handlers/CalculateBaseDamageHandler.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/pipeline/handlers/ApplyAttackerEffectsHandler.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/pipeline/handlers/ApplyWeaknessHandler.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/pipeline/handlers/ApplyResistanceHandler.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/pipeline/handlers/ApplyDefenderEffectsHandler.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/pipeline/handlers/DealDamageHandler.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/pipeline/handlers/ExecuteAttackEffectHandler.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/pipeline/handlers/BenchDamageHandler.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/pipeline/handlers/CardEffectsPostDamageHandler.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/pipeline/handlers/CheckKnockoutHandler.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/service/EnergyRequirementValidator.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/service/KnockOutResolver.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/state/AttackPhaseState.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/state/MainPhaseState.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/state/EndPhaseState.java
  - BE/src/test/java/ar/edu/utn/frc/tup/piii/game/engine/pipeline/AttackPipelineTest.java
  - BE/src/test/java/ar/edu/utn/frc/tup/piii/game/engine/state/MainPhaseStateTest.java
  - BE/src/test/java/ar/edu/utn/frc/tup/piii/game/engine/service/DamageCalculatorTest.java
---

# PASO S04.02A - AttackPipeline alineado a PLAN_MOTOR_JUEGO_3
**Grupo legacy:** 4 - Motor de Juego | **Equipo:** A | **Dificultad:** 🔥 | **Tiempo:** 8-12 h
**Estado actual:** Done!

## Que construye este subpaso

Implementa el `AttackPipeline` real del motor como F5-02/F5-04 de
`PLAN_MOTOR_JUEGO_3.md`, sin modificar el paso legacy `PASO_S04_02.md`.
El pipeline es core POJO y respeta `POJO_REGISTRY.md`: sin `@Component`,
sin `@Autowired`, sin `@PostConstruct` dentro de `game/engine/`.

## Reglas de precedencia

1. `PLAN_MOTOR_JUEGO_3.md` y `POJO_REGISTRY.md` corrigen el paso legacy:
   la cadena final tiene 11 handlers, no 9.
2. `03-combat.md` define calculo de dano, condiciones, KO y premios.
3. `GAME_ENGINE_DETALLES.md` fija Colorless, Confusion y orden de KO.
4. `GAME_ENGINE_DETALLES_PARTE2.md` fija hooks de CardHandler,
   flags ignore y efectos del defensor.
5. `PATRON_CARD_HANDLER.md` define propagacion de hooks y orden estable.

## Diferencias intencionales con PASO_S04_02 legacy

- `AttackRequest` y `AttackResult` viven en `game.engine.model`, como indica
  `POJO_REGISTRY.md`; no se crea duplicado en `game.engine.pipeline`.
- El pipeline se arma en el constructor de `AttackPipeline`, sin Spring.
- Se agregan `BenchDamageHandler` y `CardEffectsPostDamageHandler`.
- El motor no parsea `attack.text` en runtime para decisiones de juego:
  usa `AttackDefinition`, `attack_effects` y `CardHandler`.
- `MainPhaseState.ATTACH_ENERGY` guarda card IDs adjuntos, no tipos expandidos.
- `BE/pom.xml` usa Lombok `1.18.38` para recompilar tests con el JDK local
  manteniendo source/target Java 21.

## Contratos de comportamiento

- Orden estricto: `ValidateAttack`, `CalculateBaseDamage`,
  `ApplyAttackerEffects`, `ApplyWeakness`, `ApplyResistance`,
  `ApplyDefenderEffects`, `DealDamage`, `ExecuteAttackEffect`,
  `BenchDamage`, `CardEffectsPostDamage`, `CheckKnockout`.
- `EnergyRequirementValidator` satisface tipos especificos primero y
  Colorless al final; DCE cuenta como dos Colorless y Rainbow como una
  energia flexible.
- `ApplyAttackerEffectsHandler` aplica flags estructurados `IGNORE_*` y
  propaga `onBeforeWeaknessCalculation`.
- `ApplyDefenderEffectsHandler` propaga `onBeforeDamageApplied` salvo
  `ignoreDefenderEffects`.
- `ExecuteAttackEffectHandler` aplica status y contadores directos desde
  `attack_effects`.
- `BenchDamageHandler` aplica `BENCH_DAMAGE` estructurado a la Banca rival.
- `KnockOutResolver` descarta Pokemon, energias y Tool, hace que el rival
  tome premios de su propia zona de premios, verifica victoria y deja
  `awaitingReplacement` cuando corresponde.
- `AttackPhaseState` resuelve Confusion antes de validar energias, ejecuta
  el pipeline y solo pasa a `EndPhaseState` si no hay `GAME_OVER` ni
  reemplazo pendiente.

## Verificación automatizada

```bash
cd BE && ./mvnw test -Dtest=AttackPipelineTest,MainPhaseStateTest,DamageCalculatorTest,StatusEffectManagerTest,EndPhaseStateTest
cd BE && ./mvnw test
```

## Definition of Done

- [x] Outputs del subpaso existen y compilan.
- [x] `AttackPipeline` y handlers son POJO del core, sin Spring.
- [x] La cadena contiene los 11 handlers en orden.
- [x] `AttackRequest` tiene flags `ignoreWeakness`, `ignoreResistance`,
      `ignoreDefenderEffects`, `bonusDamage`, `currentDamage` y targets danados.
- [x] `CardHandler` expone hooks canonicos de pipeline y KO.
- [x] Energias adjuntas se guardan como card IDs.
- [x] KO por ataque y por condiciones usa `KnockOutResolver`.
- [x] Build recompila tests con el JDK local y Java target 21.
- [x] Tests target pasan.
- [x] Suite completa pasa.
- [x] Strings runtime en ingles, sin marcadores de deuda agregados.
- [x] `./scripts/verify_paso.sh PASO_S04_02A` retorna exit 0.

## Evidencia de cierre

- `./mvnw test -Dtest=AttackPipelineTest` -> PASS, 23 tests.
- `./mvnw test -Dtest=AttackPipelineTest,MainPhaseStateTest,DamageCalculatorTest,StatusEffectManagerTest,EndPhaseStateTest` -> PASS, 83 tests.
- `./mvnw test` -> PASS.
- `./scripts/verify_paso.sh PASO_S04_02A` -> PASS.

## Entrega al siguiente paso

- `PASO_S04_03` puede implementar handlers XY1 sobre los hooks canonicos
  de `CardHandler`.
- Los handlers de cartas pueden setear flags y `bonusDamage` en
  `onBeforeWeaknessCalculation`, reducir dano en `onBeforeDamageApplied`,
  y reaccionar en `onAfterDamageApplied` o `onKnockedOut`.
- `PASO_S05_03` puede conectar `GameEngine` real a este pipeline y completar
  publicacion WebSocket/snapshots.
