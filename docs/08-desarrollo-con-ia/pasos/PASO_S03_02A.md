---
id: PASO_S03_02A
equipo: A
bloque: 3
dep: [PASO_S03_01]
siguiente: PASO_S03_03
context_files:
  - GLOSARIO.md
  - CONVENCIONES.md
  - PLAN_MOTOR_JUEGO_3.md
  - 04-win-conditions.md
  - 06-system-logic.md
  - GAME_ENGINE_DETALLES.md
outputs:
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/service/VictoryConditionChecker.java
  - BE/src/test/java/ar/edu/utn/frc/tup/piii/game/engine/service/VictoryConditionCheckerTest.java
---

# PASO S03.02A - Subpaso de alineacion VictoryConditionChecker
**Grupo legacy:** 2 - Motor de Juego | **Equipo:** A | **Dificultad:** 🟡 | **Tiempo:** 2-3 h
**Estado actual:** Done!

## Que construye este subpaso

Implementa las condiciones de victoria del motor en el paquete canonico de
`PLAN_MOTOR_JUEGO_3.md`, sin modificar el paso legacy `PASO_S03_02.md`.
Este subpaso evita mezclar el core del motor con persistencia, ELO y
leaderboard antes de que existan los adaptadores de `PASO_S05_03`.

## Reglas de precedencia

1. `PLAN_MOTOR_JUEGO_3.md` fija el paquete canonico:
   `game.engine.service.VictoryConditionChecker`.
2. `04-win-conditions.md` define las reglas R-WIN-01 a R-WIN-04.
3. `06-system-logic.md` define los eventos `GAME_OVER`,
   `SUDDEN_DEATH_START` y `PRIZES_SET`.
4. Persistencia de `games`, ELO, wins/losses y refresh de `leaderboard`
   quedan diferidos a un subpaso de `PASO_S05_03`.

## Instrucciones para el agente

1. Crear `VictoryConditionChecker` como clase de core puro en
   `ar.edu.utn.frc.tup.piii.game.engine.service`.
2. No usar `@Component`, `@Autowired`, repositorios, `JdbcTemplate` ni JPA
   dentro del checker.
3. Agregar a `GameContext` solo el estado de cierre necesario:
   `finished`, `winnerId`, `loserId`, `endReason`.
4. Implementar los metodos publicos:
   - `checkPrizesWon(GameContext ctx, Long prizeTakerId)`
   - `checkDeckEmpty(GameContext ctx)`
   - `checkNoPokemon(GameContext ctx, Long playerId)`
   - `checkAllConditions(GameContext ctx)`
5. Emitir eventos con `GameEvent` canonico y payloads en ingles.
6. Para Muerte Subita: setear `suddenDeath=true`, dejar 1 premio por
   jugador, emitir `SUDDEN_DEATH_START` y `PRIZES_SET`, y transicionar a
   `SetupState`. El setup completo se implementa en `PASO_S03_03`.

## Tests obligatorios

- `last_prize_taken_declares_game_over_with_prizes_reason`
- `empty_deck_at_turn_start_declares_current_player_loser`
- `player_without_active_or_bench_loses`
- `both_players_losing_starts_sudden_death`
- `sudden_death_sets_one_prize_for_each_player`
- `game_over_updates_context_result_fields`
- `prize_victory_takes_priority_before_no_pokemon_check`

## Verificación automatizada

```bash
cd BE && JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ./mvnw test -Dtest=VictoryConditionCheckerTest,GameContextTest
cd BE && JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ./mvnw test
```

## Definition of Done

- [x] Outputs del subpaso existen y compilan.
- [x] `VictoryConditionChecker` vive en `game.engine.service`.
- [x] No se crea `game.victory.VictoryConditionChecker`.
- [x] El checker no depende de Spring ni de persistencia.
- [x] Eventos `GAME_OVER`, `SUDDEN_DEATH_START` y `PRIZES_SET` respetan
      `GameEvent`.
- [x] Muerte Subita deja 1 premio por jugador y entrega el flujo a
      `SetupState`.
- [x] Los tests obligatorios pasan con JDK 21.
- [x] Persistencia, ELO, wins/losses y leaderboard quedan documentados como
      responsabilidad posterior de `PASO_S05_03`.

## Evidencia de cierre

- `cd BE && JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ./mvnw test -Dtest=VictoryConditionCheckerTest,GameContextTest` -> PASS, 11 tests.
- `cd BE && JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ./mvnw test` -> PASS, 61 tests.
- `java -version` del shell por defecto usa Java 25; para este proyecto se uso JDK 21 por compatibilidad con Java 21 y Lombok.

## Entrega al siguiente paso

- `PASO_S03_03` puede leer `ctx.isSuddenDeath()` para configurar 1 premio.
- `PASO_S03_04` puede llamar `checkDeckEmpty(ctx)` antes del robo obligatorio.
- `PASO_S04_02` puede llamar `checkPrizesWon` y `checkNoPokemon` durante KO.
- `PASO_S05_03` puede persistir `finished`, `winnerId`, `loserId` y
  `endReason` desde `GameContext`.
