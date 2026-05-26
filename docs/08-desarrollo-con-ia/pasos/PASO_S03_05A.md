---
id: PASO_S03_05A
equipo: A
bloque: 3
dep: [PASO_S03_00, PASO_S03_01, PASO_S03_02A, PASO_S03_03A, PASO_S03_04A]
siguiente: PASO_S04_01
context_files:
  - GLOSARIO.md
  - CONVENCIONES.md
  - PLAN_MOTOR_JUEGO_3.md
  - 02-turn-flow.md
  - 06-system-logic.md
  - GAME_ENGINE_DETALLES.md
  - GAME_ENGINE_DETALLES_PARTE2.md
  - PATRON_CARD_HANDLER.md
  - PROTOCOLO_WEBSOCKET.md
outputs:
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/state/MainPhaseState.java
  - BE/src/test/java/ar/edu/utn/frc/tup/piii/game/engine/state/MainPhaseStateTest.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/cards/CardHandler.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/cards/NoOpCardHandler.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/cards/CardHandlerRegistry.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/cards/context/PlayItemContext.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/cards/context/PlaySupporterContext.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/cards/context/AttackValidationContext.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/cards/context/ApplyStatusContext.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/cards/context/EndTurnContext.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/cards/context/KnockOutContext.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/cards/context/AbilityContext.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/cards/context/RetreatContext.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/exception/GameActionBlockedException.java
---

# PASO S03.05A - MainPhaseState alineado a PLAN_MOTOR_JUEGO_3
**Grupo legacy:** 3 - Motor de Juego | **Equipo:** A | **Dificultad:** 🟠 | **Tiempo:** 3-5 h
**Estado actual:** Done!

## Que construye este subpaso

Implementa `MainPhaseState` como F6-02 del motor y crea la infraestructura
minima de `CardHandler` exigida por `PLAN_MOTOR_JUEGO_3.md`, sin modificar
el paso legacy `PASO_S03_05.md`.

Cubre todas las acciones de la fase principal:
`PLAY_BASIC_POKEMON`, `EVOLVE_POKEMON`, `ATTACH_ENERGY`,
`PLAY_ITEM`, `PLAY_SUPPORTER`, `PLAY_STADIUM`, `PLAY_TOOL`,
`RETREAT`, `USE_ABILITY`, `DECLARE_ATTACK` y `END_TURN`.

## Reglas de precedencia

1. `PLAN_MOTOR_JUEGO_3.md` define F6-02 `MainPhaseState`.
2. `PATRON_CARD_HANDLER.md` define `CardHandler`, `NoOpCardHandler`,
   `CardHandlerRegistry` y todos los contextos de propagacion.
3. `02-turn-flow.md` fija las restricciones de turno (energia unica,
   Supporter unico, retiro unico, primer turno sin ataque).
4. `06-system-logic.md` define eventos canonicos.
5. `GAME_ENGINE_DETALLES.md` y `GAME_ENGINE_DETALLES_PARTE2.md`
   especifican comportamiento de evolucion, Stadium y herramientas.

## Diferencias intencionales con PASO_S03_05 legacy

- `MainPhaseState` es core puro: sin `@Component`, sin `@Autowired`,
  sin repositorios, sin WebSocket directo.
- `CardHandlerRegistry` tiene `@Component` por diseno (es puerta Spring
  al core) pero `MainPhaseState` nunca lo usa directamente via Spring.
- Dos constructores: defecto con dependencias reales/no-op para produccion,
  y constructor con `CardMapper` + `CardHandlerRegistry` para tests.
- `Marker.java` no se recrea: ya entregado por S03_01/S03_00.

## Plan de implementacion

1. Crear infraestructura `CardHandler`:
   - Interfaz `CardHandler` con todos los hooks de `PATRON_CARD_HANDLER.md`.
   - `NoOpCardHandler` singleton.
   - Contextos en `game/engine/cards/context/`: `PlayItemContext`,
     `PlaySupporterContext`, `AttackValidationContext`, `ApplyStatusContext`,
     `EndTurnContext`, `KnockOutContext`, `AbilityContext`, `RetreatContext`.
   - `CardHandlerRegistry` con constructor `List<CardHandler>`, orden
     atacante → defensor, incluyendo activo, banca, Stadium y Tools.
2. Crear `GameActionBlockedException` como excepcion de bloqueo minima.
3. Actualizar `GameBoard.getAllCardsInPlay()` para incluir Stadium activo
   y Tools adjuntas.
4. Implementar `MainPhaseState.handleAction()` con los 11 casos de accion.
5. Propagar hooks antes de cada accion critica.
6. Efectos minimos: Potion, Switch, Professor Sycamore, Shauna,
   Double Colorless Energy, Stadium replacement, Tool attachment.
7. Ejecutar verificacion automatizada y marcar `Done!`.

## Contratos de comportamiento

- Las acciones bloqueadas por `CardHandler` via `GameActionBlockedException`
  fallan sin mutar mano, descarte ni tablero.
- `PLAY_BASIC_POKEMON`: valida subtipo Basic, bench < 5.
- `EVOLVE_POKEMON`: valida `turnsInPlay >= 1`, no `evolvedThisTurn`,
  `evolvesFrom` coincide con el nombre del target. Limpia condiciones
  especiales sin curar danio. Mega → transicion a `EndPhaseState`.
- `ATTACH_ENERGY`: una por turno; Double Colorless agrega 2 Colorless.
- `PLAY_SUPPORTER`: uno por turno.
- `PLAY_STADIUM`: mismo cardId bloqueado; Stadium anterior va al descarte
  del dueno original.
- `PLAY_TOOL`: un tool por Pokemon.
- `RETREAT`: bloqueado por ASLEEP/PARALYZED; un retiro por turno;
  conserva danio y tool al ir a banca; limpia condiciones del activo que
  se convierte en banca.
- `DECLARE_ATTACK`: bloqueado por `firstTurnAttackBlocked`; transiciona
  a `AttackPhaseState` si no hay bloqueo de handler.
- `END_TURN`: transiciona a `EndPhaseState`.
- Eventos canonicos emitidos: `POKEMON_PLAYED`, `POKEMON_EVOLVED`,
  `STATUS_REMOVED`, `ENERGY_ATTACHED`, `TRAINER_PLAYED`, `ABILITY_USED`,
  `RETREAT`.

## Tests obligatorios

- `play_basic_pokemon_to_bench`
- `play_basic_fails_when_bench_full`
- `play_stage1_directly_is_rejected`
- `evolve_rejected_when_zero_turns_in_play`
- `evolve_rejected_when_already_evolved_this_turn`
- `evolve_success_and_status_cleared_without_healing_damage`
- `mega_evolution_transitions_to_end_phase`
- `attach_energy_once_per_turn`
- `attach_second_energy_fails`
- `double_colorless_attaches_two_colorless`
- `retreat_blocked_when_asleep`
- `retreat_blocked_when_paralyzed`
- `retreat_preserves_damage_and_tool`
- `supporter_can_only_be_played_once_per_turn`
- `stadium_with_same_name_is_blocked`
- `new_stadium_sends_old_to_original_owners_discard`
- `item_blocked_by_card_handler_does_not_mutate_state`
- `supporter_blocked_by_card_handler_does_not_mutate_state`
- `attack_blocked_by_card_handler_does_not_mutate_state`
- `retreat_blocked_by_card_handler_does_not_mutate_state`
- `first_turn_attack_is_blocked`
- `declare_attack_transitions_to_attack_phase`
- `end_turn_transitions_to_end_phase`
- `registry_returns_handlers_in_attacker_then_defender_order`
- `registry_ignores_noop_handlers`
- `registry_includes_stadium_and_tools`
- `action_rejected_when_not_your_turn`

## Verificación automatizada

```bash
cd BE && JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ./mvnw test -Dtest=MainPhaseStateTest,DrawPhaseStateTest,SetupStateTest,VictoryConditionCheckerTest,GameContextTest
cd BE && JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ./mvnw test
```

## Definition of Done

- [x] Outputs del subpaso existen y compilan.
- [x] `MainPhaseState` vive en `game.engine.state`.
- [x] `MainPhaseState` no usa `@Component`, `@Autowired`, repositorios ni
      WebSocket directo.
- [x] `CardHandler`, `NoOpCardHandler` y `CardHandlerRegistry` existen en
      `game.engine.cards`.
- [x] Todos los contextos de propagacion existen en
      `game.engine.cards.context`, incluyendo `RetreatContext`.
- [x] `GameActionBlockedException` existe en `game.engine.exception`.
- [x] `GameBoard.getAllCardsInPlay()` incluye Stadium activo y Tools adjuntas.
- [x] Acciones bloqueadas por handler no mutan estado.
- [x] Strings runtime en ingles, sin TODO/FIXME.
- [x] Pasos previos siguen verdes.
- [x] `./scripts/verify_paso.sh PASO_S03_05A` retorna exit 0.

## Evidencia de cierre

- `./scripts/verify_paso.sh PASO_S03_05A` -> PASS, 2 checks.
- Targeted tests (MainPhaseStateTest + 4 previos): 66 tests, PASS.
- Full suite: 127 tests, 0 failures, BUILD SUCCESS.
- Busqueda `@Component|@Autowired|Repository|WebSocket|TODO|FIXME` en
  `MainPhaseState.java` y `MainPhaseStateTest.java` -> sin hallazgos.

## Entrega al siguiente paso

- `PASO_S04_01` puede asumir que `MainPhaseState` maneja las 11 acciones
  de la fase principal con validaciones completas.
- Los handlers de cartas XY1 (PASO_S04+) pueden implementar `CardHandler`
  con `@Component` y ser detectados automaticamente por `CardHandlerRegistry`.
- `AttackPhaseState`, `EndPhaseState` y `DamageCalculator` quedan para
  S04/S05.
- La resolucion real de ataques, snapshots y publicacion WebSocket quedan
  para S04/S05.
