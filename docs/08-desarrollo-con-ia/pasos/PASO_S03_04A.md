---
id: PASO_S03_04A
equipo: A
bloque: 3
dep: [PASO_S03_00, PASO_S03_01, PASO_S03_02A, PASO_S03_03A]
siguiente: PASO_S03_05
context_files:
  - GLOSARIO.md
  - CONVENCIONES.md
  - PLAN_MOTOR_JUEGO_3.md
  - 02-turn-flow.md
  - 04-win-conditions.md
  - 06-system-logic.md
  - GAME_ENGINE_DETALLES.md
  - PROTOCOLO_WEBSOCKET.md
outputs:
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/state/DrawPhaseState.java
  - BE/src/test/java/ar/edu/utn/frc/tup/piii/game/engine/state/DrawPhaseStateTest.java
---

# PASO S03.04A - Subpaso de alineacion DrawPhaseState
**Grupo legacy:** 2 - Motor de Juego | **Equipo:** A | **Dificultad:** 🟢 | **Tiempo:** 1-2 h
**Estado actual:** Done!

## Que construye este subpaso

Implementa `DrawPhaseState` como fase F6-01 del motor, alineada a
`PLAN_MOTOR_JUEGO_3.md`, sin modificar el paso legacy `PASO_S03_04.md`.
El objetivo es ejecutar el inicio de turno sobre el core puro ya entregado por
`PASO_S03_03A`: reset de flags, avance de contadores, chequeo R-WIN-02,
robo obligatorio y transicion a `MainPhaseState`.

## Reglas de precedencia

1. `PLAN_MOTOR_JUEGO_3.md` fija el orden del motor: F6-01 `DrawPhaseState`
   depende de F1, F3 y F4-04 (`VictoryConditionChecker`).
2. `PASO_S03_02A` es la implementacion real de victoria:
   `game.engine.service.VictoryConditionChecker`.
3. `PASO_S03_03A` entrega la transicion real desde `SetupState` a
   `DrawPhaseState` con `currentTurnPlayerId`, `turnNumber`, `firstTurn` y
   `firstTurnAttackBlocked` inicializados.
4. `02-turn-flow.md` define la fase obligatoria de robo.
5. `04-win-conditions.md` y `GAME_ENGINE_DETALLES.md` T-01 definen que
   `DECK_EMPTY` se verifica antes del robo obligatorio.
6. `06-system-logic.md`, `PROTOCOLO_WEBSOCKET.md` y `GLOSARIO.md` definen
   eventos, payloads y privacidad.

## Diferencias intencionales con PASO_S03_04 legacy

- El test canonico vive en `game.engine.state`, no en el paquete legacy
  `game`.
- `DrawPhaseState` debe ser core puro: sin `@Component`, sin `@Autowired`,
  sin repositorios, sin JPA y sin publicacion WebSocket directa.
- `VictoryConditionChecker` se inyecta por constructor para tests, con
  constructor por defecto que use la implementacion core real.
- `CARD_DRAWN` incluye `deckRemaining`, requerido por `06-system-logic.md`.
- El caso "deck empties mid-turn" no se implementa como efecto de Supporter en
  este subpaso; se cubre la regla aplicable a DrawPhase: si el mazo tiene 1
  carta al inicio, robarla es valido y no dispara `DECK_EMPTY` aunque el mazo
  quede vacio despues del robo.

## Plan de implementacion

1. Marcar este archivo como `Estado actual: in progress` al empezar.
2. Implementar `DrawPhaseState` con dependencia de
   `VictoryConditionChecker` por constructor y constructor default.
3. En `onEnter(GameContext context)`, validar que exista jugador activo y
   tablero activo; si falta estado minimo, fallar de forma controlada en
   `lastResult`.
4. Incrementar `turnNumber` y llamar `context.resetTurnFlags()`.
5. Para todos los Pokemon del jugador activo (`active` y `bench`):
   incrementar `turnsInPlay` y setear `evolvedThisTurn=false`.
6. Emitir `TURN_START` publico con payload:
   `playerId`, `turnNumber`.
7. Antes de tocar el deck, si el mazo del jugador activo esta vacio:
   llamar `victoryConditionChecker.checkDeckEmpty(context)` y retornar.
8. Robar exactamente 1 carta: remover `deck[0]`, agregarla a `hand`.
9. Si `context.isFirstTurn()` es true, asegurar
   `firstTurnAttackBlocked=true`.
10. Emitir `CARD_DRAWN` privado con payload:
    `playerId`, `cardId`, `deckRemaining`,
    `private=true`, `privateTargetUserId=playerId`.
11. Transicionar a `new MainPhaseState()` solo si no hubo derrota por mazo
    vacio.
12. Ejecutar la verificacion automatizada y recien despues marcar
    `Estado actual: Done!`.

## Contratos de comportamiento

- `TURN_START` ocurre antes del chequeo de mazo vacio, segun T-01.
- R-WIN-02 se evalua antes de `deck.remove(0)`.
- Si el mazo esta vacio al inicio del turno, no se emite `CARD_DRAWN`, no se
  transiciona a `MainPhaseState` y el contexto queda finalizado con
  `endReason="DECK_EMPTY"`.
- Si el mazo tiene 1 carta al inicio, se roba esa carta, el mazo queda vacio y
  el turno continua normalmente.
- Solo los Pokemon del jugador activo incrementan `turnsInPlay`; los del rival
  no cambian.
- Todos los Pokemon del jugador activo resetean `evolvedThisTurn=false`.
- `resetTurnFlags()` solo resetea flags por turno:
  `energyAttachedThisTurn`, `supporterPlayedThisTurn`, `retreatedThisTurn`.
- La fase no persiste snapshots ni publica en WebSocket real; solo encola
  `GameEvent` en `GameContext`.

## Tests obligatorios

- `draw_phase_increments_turn_and_resets_turn_flags`
- `turn_start_event_is_public_and_before_card_drawn`
- `draw_reduces_deck_by_one_and_adds_card_to_hand`
- `card_drawn_event_is_private_to_owner_with_deck_remaining`
- `empty_deck_before_draw_declares_current_player_loser_without_removing_card`
- `one_card_deck_becomes_empty_after_draw_without_deck_empty_loss`
- `turns_in_play_increment_only_for_active_player_pokemon`
- `evolved_this_turn_resets_for_active_player_pokemon`
- `first_turn_keeps_attack_blocked`
- `successful_draw_transitions_to_main_phase`

## Verificación automatizada

```bash
cd BE && JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ./mvnw test -Dtest=DrawPhaseStateTest,SetupStateTest,VictoryConditionCheckerTest,GameContextTest
cd BE && JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ./mvnw test
```

## Definition of Done

- [x] Outputs del subpaso existen y compilan.
- [x] `DrawPhaseState` vive en `game.engine.state`.
- [x] `DrawPhaseState` no usa Spring, persistencia ni WebSocket directo.
- [x] R-WIN-02 se chequea antes del robo obligatorio y nunca despues.
- [x] `TURN_START` y `CARD_DRAWN` respetan el contrato canonico de
      `GameEvent`.
- [x] `CARD_DRAWN` es privado y no filtra la carta robada al rival.
- [x] `turnsInPlay` y `evolvedThisTurn` se actualizan solo para Pokemon del
      jugador activo.
- [x] Un mazo con 1 carta al inicio del turno no produce `DECK_EMPTY` despues
      de robar.
- [x] `PASO_S03_03A` sigue pasando despues de integrar DrawPhase.
- [x] `./scripts/verify_paso.sh PASO_S03_04A` retorna exit 0.

## Evidencia de cierre

- `./scripts/verify_paso.sh PASO_S03_04A` -> PASS, 2 checks.
- `cd BE && JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ./mvnw test -Dtest=DrawPhaseStateTest,SetupStateTest,VictoryConditionCheckerTest,GameContextTest` -> PASS, 39 tests.
- `cd BE && JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ./mvnw test` -> PASS.
- Busqueda `@Component|@Autowired|Repository|JdbcTemplate|WebSocket|TODO|FIXME` en `DrawPhaseState` y `DrawPhaseStateTest` -> sin hallazgos.

## Entrega al siguiente paso

- `PASO_S03_05` puede asumir que el turno entra a `MainPhaseState` con una
  carta robada, flags de turno reseteados y contadores de Pokemon actualizados.
- `MainPhaseState` puede usar `firstTurnAttackBlocked` para impedir ataques en
  el primer turno.
- `PASO_S05_03` queda a cargo de drenar/publicar eventos, persistir snapshots,
  aplicar locks y exponer estado sanitizado por API/WebSocket.
