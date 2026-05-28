---
id: PASO_S05_SMOKE_A
equipo: A
bloque: 5
dep: [PASO_S05_04A]
siguiente: PASO_S05_SMOKE
Estado actual: pending
context_files:
  - docs/08-desarrollo-con-ia/PLAN_MOTOR_JUEGO_3.md
  - docs/08-desarrollo-con-ia/pasos/PASO_S05_SMOKE.md
  - docs/05-referencia-tecnica/GLOSARIO.md
  - docs/06-reglas-juego/06-system-logic.md
outputs:
  - BE/src/test/java/ar/edu/utn/frc/tup/piii/game/service/GameEngineIntegrationTest.java
---

# PASO_S05_SMOKE_A — Pre-condiciones del GATE 2

> Sub-paso corrector. No modifica `PASO_S05_SMOKE.md`. Resuelve el único GAP
> bloqueante detectado al verificar el estado real contra los 9 checks del SMOKE:
> `GameEngineIntegrationTest` no existe y el check #7 lo requiere explícitamente
> (`./mvnw test -Dtest=GameEngineIntegrationTest`).
>
> Una vez marcado `Done!` este paso, se ejecuta directamente `PASO_S05_SMOKE`.

---

## Estado verificado de los pasos anteriores

| Paso | Estado | Observación |
|---|---|---|
| S03_00 → S03_05A | Done! | Dominio base + deck validation + setup |
| S04_01 → S04_03A | Done! | Combat services + pipeline completo |
| S05_01 → S05_01A | Done! | Turn states + EndPhaseState |
| S05_02 → S05_02A | Done! | BotEasyStrategy integrada |
| S05_03 → S05_03A | Done! | GameEngine facade + WebSocket |
| S05_04 → S05_04A | Done! | Frontend tablero en `features/game/` |

---

## GAP bloqueante: GameEngineIntegrationTest ausente

El check #7 del SMOKE requiere:

```bash
./mvnw test -Dtest=GameEngineIntegrationTest   # PASS si: BUILD SUCCESS
```

Este archivo **no existe** en el proyecto. Debe crearse en:

```
BE/src/test/java/ar/edu/utn/frc/tup/piii/game/service/GameEngineIntegrationTest.java
```

### Qué debe hacer el test

Un `@SpringBootTest` que ejecuta una partida PvE completa desde setup hasta
`GAME_OVER` de forma automática (sin HTTP, sin WebSocket real), ejercitando la
misma ruta de código que `GameEngine.processAction()`.

**Contrato del test:**

```java
@SpringBootTest
@Transactional
class GameEngineIntegrationTest {

    // Inyectar GameEngine (@Service — único componente Spring del motor)
    // Inyectar un servicio o helper que cree partidas PvE de prueba

    @Test
    void fullPveGame_runsFromSetupToGameOver_withoutErrors() {
        // 1. Crear partida PvE con mazo starter del jugador humano vs bot EASY
        //    GameCreationService.createPveGame(humanUserId, deckId, BotDifficulty.EASY)

        // 2. Completar setup: CONFIRM_DRAW → PLACE_ACTIVE → CONFIRM_SETUP (ambos jugadores)

        // 3. Ejecutar turnos automáticamente hasta encontrar estado FINISHED:
        //    while (gameStatus != FINISHED) {
        //        if (currentPlayerId == botId) botTurnService.executeBotTurn(gameId)
        //        else executeHumanTurn(gameId)    // DECLARE_ATTACK con el primer ataque disponible
        //    }

        // 4. Assertions:
        //    assertThat(finalStatus).isEqualTo("FINISHED")
        //    assertThat(eventLog).anyMatch(e -> "GAME_OVER".equals(e.getEventType()))
        //    assertThat(snapshots.findByGameId(gameId)).isNotEmpty()
    }
}
```

### Reglas de implementación (de PLAN_MOTOR_JUEGO_3 §1)

- El test solo inyecta `@Service`/`@Component` — **nunca** instancia clases de `game/engine/` directamente
- Usar `DeterministicRandomizer` (ver §5 del plan) para que el juego sea reproducible:
  la partida no puede entrar en loop infinito por coins aleatorias
- Si el bot falla con un turno, loguear el estado del `GameContext` antes de fallar
- El test **no** valida lógica de reglas (eso está en los unit tests) — solo valida que
  el motor completa una partida sin excepciones no manejadas ni NPE

### Estrategia para terminar la partida

El bot EASY ya implementado elige: atacar si puede, o pasar turno.
El humano "automático" en el test debe: declarar ataque con el primer ataque disponible
que pueda costear, o pasar turno con `END_TURN`. La partida termina cuando un jugador
se queda sin premios o sin Pokémon en banca tras un KO.

Límite de seguridad: si después de 200 turnos la partida no terminó, fallar con
`assertThat(turnCount).isLessThan(200)` para evitar que el test cuelgue.

---

## Verificación de cobertura antes del SMOKE

Antes de ejecutar `PASO_S05_SMOKE`, confirmar con JaCoCo que los 4 componentes
críticos superan el umbral. Correr:

```bash
cd BE && ./mvnw test jacoco:report
```

Clases críticas y ubicaciones del reporte:
- `DamageCalculator`        → `game/engine/service/DamageCalculator`
- `StatusEffectManager`     → `game/engine/service/StatusEffectManager`
- `AttackPipeline`          → `game/engine/pipeline/AttackPipeline`
- `VictoryConditionChecker` → `game/engine/service/VictoryConditionChecker`

Si alguna clase está por debajo del 90%, agregar los casos faltantes al test
existente (no crear archivos nuevos). Los tests existentes están en:
- `DamageCalculatorTest.java`
- `StatusEffectManagerTest.java`
- `AttackPipelineTest.java`
- `VictoryConditionCheckerTest.java`

**Nota:** los casos de prueba de los card handlers (#10 al #18 del SMOKE) son
verificaciones manuales o de integración — no cambian la cobertura de las 4
clases críticas. No confundirlos con los unit tests de cobertura.

---

## Verificación FE antes del SMOKE

El check #3 del SMOKE verifica el estado sanitizado via `GET /api/games/{id}/state`.
El frontend (S05_04A) ya está implementado. Verificar que el build pase:

```bash
cd FE && ng build --configuration=production
```

Si hay errores de TypeScript strict, corregirlos antes de continuar.
Los componentes están en `FE/src/app/features/game/`.

---

## Verificación del campo eventType (no type)

El SMOKE check #5 verifica que los eventos WebSocket usen `eventType`
(SCREAMING_SNAKE_CASE) — no `type`. Verificar en `GameEvent.java` que el campo
serializado sea `eventType`. De PLAN_MOTOR_JUEGO_3 §8:

```json
{
  "eventType": "DAMAGE_DEALT",
  "gameId": 42,
  "timestamp": "2026-05-06T15:00:00Z",
  "payload": { ... }
}
```

Si la serialización usa `type`, agregar `@JsonProperty("eventType")` al campo.
El FE lee `event.eventType` (definido en `game.models.ts`).

---

## Definition of Done

- [ ] `GameEngineIntegrationTest.java` existe y pasa (`BUILD SUCCESS`)
- [ ] La partida PvE automatizada llega a `GAME_OVER` sin excepciones no manejadas
- [ ] `./mvnw test jacoco:report` pasa — sin necesidad de verificar porcentajes aún
  (eso lo hace el SMOKE)
- [ ] `ng build --configuration=production` pasa sin errores TypeScript
- [ ] El campo serializado en `GameEvent` es `eventType` (verificado por inspección o test)
- [ ] Marcar este archivo `Estado actual: Done!` antes de ejecutar `PASO_S05_SMOKE`

---

## Entrega al paso siguiente

Con este paso completo, `PASO_S05_SMOKE` puede ejecutarse directamente:
- Check #7 tiene su test
- Los 4 tests de cobertura existen y pasan
- El build FE no bloquea
- El formato de eventos es canónico

El equipo solo necesita levantar el entorno (`docker compose up`, BE + FE) y
ejecutar los 9 checks + 9 checks de card handlers del SMOKE.
