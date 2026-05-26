---
id: PASO_S03_03A
equipo: A
bloque: 3
dep: [PASO_S03_00, PASO_S03_01, PASO_S03_02A, PASO_S02_01, PASO_S02_03]
siguiente: PASO_S03_04
context_files:
  - GLOSARIO.md
  - CONVENCIONES.md
  - PLAN_MOTOR_JUEGO_3.md
  - 01-setup.md
  - 04-win-conditions.md
  - 05-deck-validation.md
  - 06-system-logic.md
  - 07-edge-cases.md
  - GAME_ENGINE_DETALLES.md
  - PROTOCOLO_WEBSOCKET.md
outputs:
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/GameContext.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/model/CoinResult.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/port/RandomizerPort.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/shared/util/SecureRandomizer.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/state/SetupState.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/service/VictoryConditionChecker.java
  - BE/src/test/java/ar/edu/utn/frc/tup/piii/shared/util/DeterministicRandomizer.java
  - BE/src/test/java/ar/edu/utn/frc/tup/piii/game/engine/state/SetupStateTest.java
---

# PASO S03.03A - Subpaso de alineacion SetupState
**Grupo legacy:** 2 - Motor de Juego | **Equipo:** A | **Dificultad:** 🔴 | **Tiempo:** 6-9 h
**Estado actual:** Done!

## Que construye este subpaso

Implementa `SetupState` completo para el core del motor, alineado a
`PLAN_MOTOR_JUEGO_3.md`, sin modificar el paso legacy `PASO_S03_03.md`.
Este subpaso reemplaza las partes no testeables o prematuras del paso legacy
por contratos de core puro que puedan ser usados luego por `PASO_S05_03`.

## Reglas de precedencia

1. `PLAN_MOTOR_JUEGO_3.md` fija dependencias de F3-01: F1, F2 y
   `RandomizerPort`.
2. `01-setup.md` define el comportamiento de setup, mulligan, premios,
   coin flip y restriccion del primer turno.
3. `06-system-logic.md` y `PROTOCOLO_WEBSOCKET.md` definen eventos,
   payloads y privacidad.
4. `PASO_S03_02A` es la implementacion real de victoria para este bloque;
   `PASO_S03_02.md` queda como legacy.
5. Persistencia de `games`, endpoints `/games`, snapshots y sanitizacion
   final de `GameEngine.getState()` quedan para `PASO_S05_03`.

## Diferencias intencionales con PASO_S03_03 legacy

- No usar `Collections.shuffle(deck, new SecureRandom())` directamente dentro
  de `SetupState`; usar `RandomizerPort` para permitir tests deterministas.
- No ubicar el test en `BE/src/test/java/.../game/SetupStateTest.java`;
  ubicarlo en el paquete canonico `game.engine.state`.
- No exigir la verificacion `curl /games` en este subpaso, porque
  `GameEngine` todavia es facade vacio y la persistencia se integra en
  `PASO_S05_03`.
- No elegir automaticamente Activo/Banca si el jugador debe decidir; el estado
  debe esperar acciones `PLACE_ACTIVE`, `PLACE_BENCH` y `CONFIRM_SETUP`.

## Plan de implementacion

1. Marcar este archivo como `Estado actual: in progress` al empezar.
2. Crear `CoinResult`, `RandomizerPort`, `SecureRandomizer` y
   `DeterministicRandomizer` para tests.
3. Ajustar `GameContext` solo con el estado minimo serializable que
   `SetupState` necesite para progresar por acciones y para repetir Muerte
   Subita con 1 premio.
4. Implementar `SetupState` como core puro: sin `@Component`, sin
   `@Autowired`, sin repositorios, sin JPA y sin `JdbcTemplate`.
5. Resolver en `onEnter` el barajado inicial, robo de 7 cartas y mulligan:
   Caso A reinicia sin incrementar contadores; Caso B usa
   `extraCardsDrawn = max(0, mulliganCount - 1)`.
6. Implementar `handleAction` para setup:
   `PLACE_ACTIVE`, `PLACE_BENCH`, `CONFIRM_SETUP` y rechazo explicito de
   acciones invalidas.
7. Al confirmar ambos jugadores, colocar premios despues de mano/setup,
   revelar Pokemon, emitir eventos, lanzar moneda, setear primer turno y
   transicionar a `DrawPhaseState`.
8. Mantener compatible `VictoryConditionChecker.initiateSuddenDeath()` con el
   nuevo `SetupState` sin introducir dependencias Spring en el checker.
9. Ejecutar la verificacion automatizada y recien despues marcar
   `Estado actual: Done!`.

## Contratos de comportamiento

- Un Pokemon Basico es `supertype == "Pokemon" | "Pokémon"`,
  `subtypes` contiene `Basic` y no contiene `Restored`.
- Pokemon con `Basic` + `EX` cuenta como Basico.
- Pokemon `Restored`, `Stage 1`, `Stage 2` o `MEGA` sin `Basic` no cuenta.
- El setup falla con error controlado si un mazo no tiene exactamente 60
  cartas o no puede producir un Basico luego del limite de seguridad.
- Las listas de `deck`, `hand`, `prizes`, `discardPile` y `bench` deben seguir
  siendo mutables.
- Premios: 6 por jugador en partida normal; 1 por jugador cuando
  `ctx.isSuddenDeath()` es true.
- Invariante post-setup por jugador:
  `deck.size() + hand.size() + prizes.size() + inPlayCount == 60`.
- Las cartas extra de mulligan quedan en mano; si son Basico, el jugador puede
  colocarlas en Banca con `PLACE_BENCH`, pero no es obligatorio.
- `CARD_DRAWN` es privado; `MULLIGAN`, `PRIZES_SET`, `COIN_FLIP` y
  `GAME_START` son publicos.
- `GAME_START` debe incluir `players`, `deckSizes` y `firstPlayerId`.
- `COIN_FLIP` usa payload `context: "FIRST_TURN"` y resultado
  `"HEADS"` o `"TAILS"`.
- Antes de transicionar a `DrawPhaseState`: `currentTurnPlayerId` queda seteado,
  `turnNumber` queda en 0, `firstTurn` queda true y
  `firstTurnAttackBlocked` queda true.

## Tests obligatorios

- `setup_waits_for_player_choices_before_starting_game`
- `setup_happy_path_places_prizes_after_confirming_both_players`
- `setup_uses_one_prize_in_sudden_death`
- `basic_detection_accepts_basic_ex`
- `basic_detection_rejects_restored_stage1_and_mega_without_basic`
- `mulligan_case_a_both_without_basic_restarts_without_counts`
- `mulligan_case_b_one_mulligan_draws_no_extra_cards`
- `mulligan_case_b_two_mulligans_draws_one_extra_card`
- `extra_mulligan_basic_card_can_be_benched_but_is_not_forced`
- `setup_deck_consistency_counts_in_play_cards`
- `card_drawn_events_are_private`
- `game_start_coin_flip_sets_first_turn_player`
- `invalid_setup_actions_return_failure_without_mutating_board`
- `victory_checker_sudden_death_still_transitions_to_setup`

## Verificación automatizada

```bash
cd BE && JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ./mvnw test -Dtest=SetupStateTest,VictoryConditionCheckerTest,GameContextTest
cd BE && JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ./mvnw test
```

## Definition of Done

- [x] Outputs del subpaso existen y compilan.
- [x] `SetupState` vive en `game.engine.state` y no usa Spring ni
      persistencia.
- [x] `RandomizerPort` vive en `game.engine.port`; produccion usa
      `SecureRandomizer` y tests usan `DeterministicRandomizer`.
- [x] No hay `new Random(...)` ni semillas fijas en el setup.
- [x] Mulligan Caso A y Caso B cumplen `01-setup.md` y los eventos de
      `06-system-logic.md`.
- [x] Primer mulligan del Caso B no otorga carta extra al oponente.
- [x] Premios se toman despues de la mano y de las decisiones de setup.
- [x] Muerte Subita reutiliza setup completo con 1 premio por jugador y nuevo
      coin flip.
- [x] Eventos privados no filtran mano, mazo ni premios al rival.
- [x] `PASO_S03_02A` sigue pasando despues de adaptar la transicion a setup.
- [x] `./scripts/verify_paso.sh PASO_S03_03A` retorna exit 0.

## Evidencia de cierre

- `./scripts/verify_paso.sh PASO_S03_03A` -> PASS, 2 checks.
- `cd BE && JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ./mvnw test -Dtest=SetupStateTest,VictoryConditionCheckerTest,GameContextTest` -> PASS, 25 tests.
- `cd BE && JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ./mvnw test` -> PASS, 75 tests.
- Busqueda `TODO|FIXME|new Random|@Autowired|JdbcTemplate|Repository|@Component` en los archivos tocados del setup -> sin hallazgos.

## Entrega al siguiente paso

- `PASO_S03_04` puede asumir que una partida confirmada queda en
  `DrawPhaseState`, con `currentTurnPlayerId`, `turnNumber`, `firstTurn` y
  `firstTurnAttackBlocked` inicializados.
- `DrawPhaseState` puede robar la carta obligatoria del primer turno sin
  volver a ejecutar setup.
- `PASO_S05_03` queda a cargo de conectar el core con endpoints, snapshots,
  locks, publicacion WebSocket real y `GameEngine.getState()` sanitizado.
