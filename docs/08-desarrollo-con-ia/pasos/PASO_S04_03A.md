---
id: PASO_S04_03A
equipo: A
bloque: 4
dep: [PASO_S03_00, PASO_S03_01, PASO_S03_02A, PASO_S03_03A, PASO_S03_04A, PASO_S03_05A, PASO_S04_01, PASO_S04_02A]
siguiente: PASO_S05_01
context_files:
  - CONVENCIONES.md
  - POJO_REGISTRY.md
  - PLAN_MOTOR_JUEGO_3.md
  - 02-turn-flow.md
  - 03-combat.md
  - 06-system-logic.md
  - PATRON_CARD_HANDLER.md
  - GAME_ENGINE_DETALLES_PARTE2.md
outputs:
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/cards/xy1/
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/configs/GameEngineConfig.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/cards/context/ApplyStatusContext.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/service/StatusEffectManager.java
  - BE/src/test/java/ar/edu/utn/frc/tup/piii/game/engine/cards/xy1/CardHandlersXY1Test.java
---

# PASO S04.03A - Card Handlers XY1 POJO
**Grupo legacy:** 4 - Motor de Juego | **Equipo:** A | **Dificultad:** 🔴 | **Tiempo:** 8-12 h
**Estado actual:** Done!

## Que construye este subpaso

Implementa los handlers de cartas XY1 del `PASO_S04_03.md` como POJO puros.
Este subpaso no modifica el paso legacy: lo complementa para resolver la
ambiguedad entre autodeteccion Spring y core POJO.

## Reglas de precedencia

1. `POJO_REGISTRY.md` y `PLAN_MOTOR_JUEGO_3.md` deciden ante cualquier ambiguedad.
2. Ninguna clase dentro de `game/engine/` puede usar Spring.
3. `GameEngineConfig` registra los handlers explicitamente con `new` y arma el registry.
4. `PASO_S04_03.md` define el alcance funcional, no el mecanismo de wiring.

## Verificación automatizada

```bash
cd BE && ./mvnw test -Dtest=CardHandlersXY1Test
cd BE && ./mvnw test -Dtest=AttackPipelineTest,MainPhaseStateTest,StatusEffectManagerTest,EndPhaseStateTest,CardHandlersXY1Test
cd BE && ./mvnw test
```

## Definition of Done

- [x] Handlers XY1 existen como POJO sin `@Component`, `@Service`, `@Autowired` ni `@PostConstruct`.
- [x] `GameEngineConfig` registra los handlers con lista explicita.
- [x] Ignore flags, markers M-02/M-03, bloqueos, Sweet Veil y reacciones tienen tests.
- [x] `STATUS_BLOCKED` se emite sin `STATUS_APPLIED` cuando Sweet Veil bloquea.
- [x] Tests target y suite completa pasan.
- [x] `./scripts/verify_paso.sh PASO_S04_03A` retorna exit 0.

## Evidencia de cierre

- `cd BE && ./mvnw test -Dtest=CardHandlersXY1Test` -> PASS, 12 tests.
- `cd BE && ./mvnw test -Dtest=AttackPipelineTest,MainPhaseStateTest,StatusEffectManagerTest,EndPhaseStateTest,CardHandlersXY1Test` -> PASS, 83 tests.
- `cd BE && ./mvnw test` -> PASS, 198 tests.
- `rg -n "@Component|@Service|@Autowired|@Repository|@PostConstruct|@Value|@Inject" BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine` -> solo `GameEngine.java:@Service`.
- `./scripts/verify_paso.sh PASO_S04_03A` -> PASS.

## Entrega al siguiente paso

`PASO_S05_01` y `PASO_S05_03` pueden usar `CardHandlerRegistry` con los handlers
XY1 ya registrados sin introducir dependencias Spring dentro del core.
