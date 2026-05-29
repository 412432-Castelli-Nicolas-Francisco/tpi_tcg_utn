# Informe de faltantes — EPIC-04 Motor de Juego

**Fecha:** 2026-05-29
**Alcance:** Issues HU-04-00 a HU-04-09 (EPIC-04 — Motor de Juego)
**Rama revisada:** `feature/match-making`
**Método:** Contraste de los criterios de aceptación de cada issue contra el código en `BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine` y la planificación en `docs/08-desarrollo-con-ia/pasos`.

---

## 1. Resumen ejecutivo

De las 10 issues del motor, **9 cumplen** con sus criterios de aceptación y **1 está parcialmente implementada (HU-04-09)**.

El motor en memoria está completo y bien testeado. El faltante se concentra en los **efectos post-partida** de HU-04-09: economía (coins), estadísticas de usuario (wins/losses), ELO y refresh del leaderboard. Esa lógica fue **diferida deliberadamente** durante la implementación del motor y **nunca fue retomada** por el paso al que se delegó.

---

## 2. Estado por issue

| Issue | Estado | Observación |
|---|---|---|
| #67 HU-04-00 Setup motor | ✅ Cumple | Packages, `GameState` (FSM), `PlayerBoard`, `InPlayPokemon`, `GameEngine` dispatcher, validador, `GameEvent` + `GameEventPublisher` (STOMP). Verificar doc `MOTOR_ARQUITECTURA.md` (TT-12). |
| #32 HU-04-01 Iniciar partida | ✅ Cumple | `SetupState`: `SecureRandomizer`, mano 7, mulligan casos A/B, 6 premios, invariante ==60, coin flip, privacidad de mano. |
| #33 HU-04-02 Robar carta | ✅ Cumple | `DrawPhaseState`: chequeo de mazo vacío ANTES del robo (R-WIN-02), `turnsInPlay++`, `evolvedThisTurn=false`, `CARD_DRAWN` privado. |
| #34 HU-04-03 Jugar básico | ✅ Cumple | Rechaza no-básico, banco lleno (5), `instanceId` UUID, evento `POKEMON_PLAYED`. |
| #35 HU-04-04 Adjuntar energía | ✅ Cumple | Flag `energyAttachedThisTurn`, Double Colorless = 2 unidades, evento `ENERGY_ATTACHED`. |
| #36 HU-04-05 Evolucionar | ✅ Cumple | `turnsInPlay>=1` y `!evolvedThisTurn`, cura condiciones conservando daño, Mega → `EndPhaseState`, conserva energías/tool. |
| #37 HU-04-06 Atacar (pipeline) | ✅ Cumple | Los 9 handlers en orden (+ Bench/PostDamage extra sin romper el core), fórmula con mín 0, daño directo/banca ignoran weak/res, energías por tipo antes de Colorless, confusión 30 a sí mismo, `firstTurnAttackBlocked`. |
| #38 HU-04-07 Retirar | ✅ Cumple | Bloqueo si ASLEEP/PARALYZED, flag `retreatedThisTurn`, cura condiciones sin tocar daño, energías al descarte según `retreatCost`. |
| #39 HU-04-08 Tomar premios | ✅ Cumple | `KnockOutResolver`: 1 premio normal / 2 EX-MEGA, premio a la mano del KO'er, R-WIN-03 si banca vacía, carta+adjuntos al descarte. |
| #40 HU-04-09 Ganar partida | ⚠️ **Parcial** | Motor de victoria OK; faltan economía, stats, ELO y leaderboard (ver §3). |

---

## 3. Detalle del faltante — HU-04-09

### Lo que SÍ está implementado (motor en memoria)

`VictoryConditionChecker` (`game/engine/service/VictoryConditionChecker.java`) cumple:

- **AC1** R-WIN-01 PRIZES — `checkPrizesWon()`
- **AC2** R-WIN-02 DECK_EMPTY — `checkDeckEmpty()`
- **AC3** R-WIN-03 NO_POKEMON — `checkNoPokemon()`
- **AC4** Muerte súbita sin empate, 1 premio — `checkAllConditions()` / `initiateSuddenDeath()`

`declareWinner()` setea `finished/winnerId/loserId/endReason` en el `GameContext` y emite el evento `GAME_OVER`.

### Lo que FALTA

| Criterio | Descripción | Estado en código |
|---|---|---|
| **AC5** | Actualizar ELO solo en `matchType=QUEUE` (PVE y ROOM no impactan ranking) | ❌ No existe ningún cálculo de ELO al finalizar |
| **AC6** | `wins`/`losses` actualizados + `REFRESH MATERIALIZED VIEW CONCURRENTLY leaderboard` | ❌ No se actualizan stats de usuario; la vista `leaderboard` (definida en `V11__views.sql`) nunca se refresca |
| **AC7** | Reward de coins: QUEUE/ROOM → ganador +50, perdedor +10 vía `walletService.creditCoins(reason=MATCH_REWARD, ref_table='games', ref_id=gameId)`; PvE sin reward; ambas operaciones en la misma transacción que cierra la partida | ❌ No existe `creditCoins`; no hay reward de partida |
| **RNF-Auditoría** | Cada partida QUEUE/ROOM finalizada debe producir exactamente 2 filas en `wallet_transactions` (una por jugador) con `ref_id=gameId` | ❌ No se generan transacciones de wallet por partida |

**Verificación realizada:** `grep` en todo `BE/src/main/java` → `creditCoins` = 0 resultados, ningún listener procesa `GAME_OVER` para reward/ELO/leaderboard. Las referencias a `elo`/`ranking` en `MatchmakingService` y `GameCreationServiceImpl` corresponden a creación/matchmaking, no al cierre de partida.

---

## 4. Mapeo del faltante a la planificación (`08-desarrollo-con-ia/pasos`)

| Faltante | ¿Paso que lo cubre? | Situación |
|---|---|---|
| ELO en QUEUE (AC5) | **PASO_S03_02** (legacy), `declareWinner()` punto 3 | Diferido y no reimplementado |
| wins/losses + refresh leaderboard (AC6) | **PASO_S03_02** (legacy), `declareWinner()` puntos 1-2 y 5 | Diferido y no reimplementado |
| Ranking por ligas (+25 pts, paralelo al ELO) | **PASO_S09_01** | Especificado, no implementado |
| Coins +50/+10 `MATCH_REWARD` (AC7) | **Ningún paso** | No existe planificación |
| Auditoría `wallet_transactions` por partida | **Ningún paso** | No existe planificación |

> Nota: el único `creditCoins` planificado está en **PASO_S08_04** (Mercado Pago), pero acredita coins de **compras**, no de partidas.

---

## 5. La cadena del hueco (cómo quedó sin implementar)

1. **PASO_S03_02** (legacy, marcado "Done!") describe el `declareWinner()` completo: status `FINISHED` en BD, `wins++`/`losses++`, cálculo ELO solo si QUEUE, y `REFRESH MATERIALIZED VIEW CONCURRENTLY leaderboard`.

2. **PASO_S03_02A** (la variante que realmente se implementó) **difirió a propósito** esa parte. Cita textual del paso:
   > *"Persistencia de `games`, ELO, wins/losses y refresh de `leaderboard` quedan diferidos a un subpaso de `PASO_S05_03`."*

   Dejó el `VictoryConditionChecker` como **POJO puro** en `game.engine.service` (sin Spring, sin JDBC/JPA), que es exactamente el estado actual.

3. **PASO_S05_03A** (el subpaso que debía retomar lo diferido) **no lo retomó**: su Definition of Done cubre Facade, WebSocket, lock Redis y persistencia de *snapshots/eventos*, pero **no menciona ELO, wins/losses, leaderboard ni coins**. Solo persiste el resultado vía snapshot.

→ **El efecto post-partida quedó en tierra de nadie entre S03_02A y S05_03A.**

---

## 6. Observaciones adicionales

- **Paquete desalineado:** los pasos S03_02 y S09_01 referencian el paquete viejo `game/victory/VictoryConditionChecker.java`, mientras que la implementación canónica vive en `game/engine/service/VictoryConditionChecker.java`. Cualquier reactivación debe corregir esa ruta.
- **Restricción arquitectónica:** el `VictoryConditionChecker` es POJO puro (regla de `POJO_REGISTRY.md`). El cierre con efectos de BD/economía **no puede ir dentro del checker**; debe vivir en un adapter/servicio Spring (`@Service`/`@Transactional`) que reaccione al `GAME_OVER` o sea invocado por el `GameEngine` tras `declareWinner()`.
- **Cobertura:** los módulos críticos cumplen ≥90% (`DamageCalculator` 92%, `StatusEffectManager` 98.8%, `AttackPipeline` 99.3%, `VictoryConditionChecker` 96.2% según evidencia de S05_03A). La cobertura global quedó en 74.4% por código pre-existente fuera del scope del motor.
- **Doc pendiente:** verificar existencia de `MOTOR_ARQUITECTURA.md` (TT-04-00-12 de #67).

---

## 7. Recomendación para cerrar HU-04-09

Crear un **nuevo paso/subpaso** (no existe ninguno que lo cubra completo) que implemente un adapter de cierre de partida en la capa Spring:

1. **Servicio de cierre `@Service @Transactional`** que se dispare al `GAME_OVER`:
   - Persistir `games`: `status=FINISHED`, `winner_id`, `ended_at`.
   - `wins++` / `losses++` (o `draws++` en muerte súbita) en `users`.
   - ELO solo si `matchType=QUEUE` (fórmula K=32).
   - `RankingService.addWinPoints()` si `QUEUE` o `ROOM` (reactiva PASO_S09_01).
   - `REFRESH MATERIALIZED VIEW CONCURRENTLY leaderboard`.
2. **Reward de coins (AC7 — sin paso previo):**
   - `walletService.creditCoins(winnerId, +50, reason=MATCH_REWARD, ref_table='games', ref_id=gameId)`.
   - `walletService.creditCoins(loserId, +10, ...)`.
   - PvE: delta=0, sin fila en `wallet_transactions`.
   - Ambas credit-operations en la misma transacción que el cierre; si fallan, rollback de la transición a `FINISHED`.
3. **Auditoría:** garantizar exactamente 2 filas en `wallet_transactions` por partida QUEUE/ROOM.
4. Corregir la referencia de paquete (`game/victory` → `game/engine/service`) en los pasos S03_02 y S09_01.

---

*Informe generado a partir de la revisión de código y planificación. No se aplicaron cambios al código.*
