---
id: PASO_S05_02A
equipo: A
bloque: 5
dep: [PASO_S03_00, PASO_S03_01, PASO_S03_02A, PASO_S03_03A, PASO_S03_04A, PASO_S03_05A, PASO_S04_01, PASO_S04_02A, PASO_S04_03A, PASO_S05_01A]
siguiente: PASO_S05_03
context_files:
  - CONVENCIONES.md
  - GLOSARIO.md
  - POJO_REGISTRY.md
  - PLAN_MOTOR_JUEGO_3.md
  - 06-reglas-juego/02-turn-flow.md
  - 06-reglas-juego/03-combat.md
  - 06-reglas-juego/06-system-logic.md
  - EPIC-08-BOT/EPIC.md
outputs:
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/bot/BotActionExecutor.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/bot/BotAgent.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/bot/BotDelay.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/bot/BotEasyStrategy.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/bot/BotStrategy.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/bot/BotTurnService.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/bot/ThreadSleepBotDelay.java
  - BE/src/test/java/ar/edu/utn/frc/tup/piii/game/engine/bot/BotAgentTest.java
---

# PASO S05_02A — Bot EASY POJO

**Estado actual:** Done!

## Por qué existe este subpaso

`PASO_S05_02.md` es legacy y pide `BotAgent @Component` y `BotTurnService @Service`.
Eso contradice `PLAN_MOTOR_JUEGO_3.md` y `POJO_REGISTRY.md`: el core bajo
`game/engine/` debe ser POJO, y `GameEngine` es el unico `@Service` que toca el
core. Este subpaso reemplaza operativamente el legacy sin modificarlo.

## Qué construye

Bot EASY como estrategia POJO que calcula acciones validas y ejecuta un turno
sin bloquear el motor:

- Coloca Pokemon Basic de la mano en Banca si hay espacio.
- Adjunta una Energy al Activo si no adjunto este turno.
- Declara un ataque costeable si existe.
- Usa `END_TURN` como fallback en fase principal.
- Si espera reemplazo post-KO, solo genera `REPLACE_ACTIVE_AFTER_KO`.
- Aplica delay de 500 a 1000 ms entre acciones mediante una abstraccion
  inyectable, para testear sin dormir.

## Contratos

- Todas las clases en `game.engine.bot` son POJO: sin `@Component`, `@Service`,
  `@Autowired`, `@PostConstruct` ni dependencias Spring.
- `BotActionExecutor` es el puerto local que `PASO_S05_03` debe adaptar a
  `GameEngine.processAction(gameId, botId, action)`.
- `BotTurnService` no modifica el estado directamente; siempre ejecuta acciones
  por `BotActionExecutor`.
- `BotEasyStrategy.getAvailableActions(ctx)` nunca devuelve lista vacia para un
  turno principal normal: incluye `END_TURN`.
- Durante `awaitingReplacement`, no incluye `END_TURN`; devuelve reemplazos
  validos o lista vacia si no hay banca.

## Verificación automatizada

```bash
cd BE && ./mvnw test -Dtest=BotAgentTest,MainPhaseStateTest,AttackPipelineTest,EndPhaseStateTest
cd BE && ./mvnw test
```

## Definition of Done

- [x] Todos los outputs existen.
- [x] El paquete `game.engine.bot` no contiene anotaciones Spring.
- [x] `BotEasyStrategy` retorna solo acciones basicas validas segun el estado
      actual y costo de energia.
- [x] `BotTurnService` corta siempre: ataque termina el turno, `END_TURN`
      cierra fallback, y existe limite anti-loop.
- [x] Delay testeado entre 500 y 1000 ms sin sleeps reales.
- [x] Tests focalizados y suite completa pasan.
- [x] `./scripts/verify_paso.sh PASO_S05_02A` retorna exit 0.

## Resultado de verificación

- `cd BE && ./mvnw test -Dtest=BotAgentTest,MainPhaseStateTest,AttackPipelineTest,EndPhaseStateTest` -> PASS, 72 tests.
- `cd BE && ./mvnw test` -> PASS, 221 tests.
- `rg` de anotaciones Spring en `game.engine.bot` -> sin coincidencias.
- `./scripts/verify_paso.sh PASO_S05_02A` -> PASS.

## Entrega al siguiente paso

`PASO_S05_03` puede construir el Facade real y conectar:

```java
new BotTurnService(botEasyStrategy, (ctx, action) ->
    gameEngine.processAction(ctx.getGameId(), action.playerId(), action)
)
```

cuando el contexto cargado sea `matchType = "PVE"`, `botDifficulty = "EASY"`
y `currentTurnPlayerId` corresponda al bot.
