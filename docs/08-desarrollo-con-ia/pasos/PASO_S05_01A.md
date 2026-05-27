---
id: PASO_S05_01A
equipo: A
bloque: 5
dep: [PASO_S05_01]
siguiente: PASO_S05_02A
context_files:
  - GAME_ENGINE_DETALLES_PARTE2.md
  - PLAN_MOTOR_JUEGO_3.md
  - CONVENCIONES.md
outputs:
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/game/engine/service/StatusEffectManager.java
  - BE/src/test/java/ar/edu/utn/frc/tup/piii/game/engine/state/EndPhaseStateTest.java
  - docs/08-desarrollo-con-ia/pasos/PASO_S05_01.md
---

# PASO S05_01A - Complemento EndPhaseState

**Estado actual:** Done!

## Propósito

Complementa `PASO_S05_01` con las convenciones incorporadas por `PLAN_MOTOR_JUEGO_3.md`
sin modificar el contrato original del paso. Este sub-paso resuelve la ambigüedad entre el
pseudocódigo base y la nota sobre `onEndTurn`, y agrega los criterios de evento y test que
faltan para cerrar el DOD.

## Referencias adicionales

- `GAME_ENGINE_DETALLES_PARTE2.md`: marcadores M-02 y M-03, limpieza en hooks de fin de turno.
- `PLAN_MOTOR_JUEGO_3.md`: F6-04 `EndPhaseState (orden fijo)`.
- `CONVENCIONES.md`: el estado operativo se registra en el archivo PASO; `ESTADO_PASOS.md`
  es histórico y no se modifica durante este paso.

## Resolución de ambigüedad de ordering

| Fuente | Orden declarado |
|---|---|
| `PASO_S05_01` pseudocódigo | POISONED -> BURNED -> ASLEEP -> PARALYZED -> KO -> switch player |
| Nota importante de `PASO_S05_01` | curar PARALYZED -> `onEndTurn` -> condiciones -> KO -> switch player |
| Implementación canónica | `propagateEndTurn` -> `processBetweenTurns` -> switch player |

El orden canónico para el motor queda:

1. Propagar `onEndTurn` al `CardHandlerRegistry` antes de cambiar jugador.
2. Ejecutar `StatusEffectManager.processBetweenTurns(ctx)` para ambos jugadores.
3. Resolver KOs y victoria dentro de `processBetweenTurns`.
4. Si no terminó la partida y no hay reemplazo pendiente, cambiar jugador y entrar en `DrawPhaseState`.

Esta resolución mantiene el orden interno estricto de condiciones:
POISONED -> BURNED -> ASLEEP -> PARALYZED -> KOs. Además permite que los handlers limpien
marcadores M-02/M-03 antes del procesamiento entre turnos.

## DOD adicional

- `BURNED` con moneda `HEADS` emite `BETWEEN_TURNS_DAMAGE` con `amount: 0`.
- `STATUS_REMOVED` incluye `reason: WOKE_UP` cuando se cura `ASLEEP`.
- `STATUS_REMOVED` incluye `reason: PARALYSIS_EXPIRED` cuando expira `PARALYZED`.
- `EndPhaseStateTest` cubre:
  - `burn_heads_no_damage_burned_condition_remains`
  - `burn_tails_20_damage_burned_condition_remains`
  - `asleep_heads_removes_condition`
  - `asleep_tails_condition_stays`
  - `paralyzed_cured_at_end_of_own_turn`
  - `paralyzed_not_cured_in_opponents_end_phase`
  - `poison_ko_between_turns_takes_prize_and_checks_victory`
  - `both_players_conditions_processed_independently`
  - `strict_order_poison_burn_sleep_paralyzed`
- `PASO_S05_01.md` y este archivo quedan con `Estado actual: Done!` al cerrar.
- No se modifica `ESTADO_PASOS.md`.

## Verificación automatizada

```bash
cd BE && ./mvnw test -Dtest=EndPhaseStateTest,StatusEffectManagerTest,CardHandlersXY1Test
cd BE && ./mvnw test
```

## Definition of Done

- [x] `EndPhaseState` propaga `onEndTurn` antes de condiciones y cambio de jugador.
- [x] `StatusEffectManager` conserva el orden interno POISONED -> BURNED -> ASLEEP -> PARALYZED -> KOs.
- [x] Eventos `BETWEEN_TURNS_DAMAGE` y `STATUS_REMOVED` incluyen los datos requeridos.
- [x] Tests focalizados y suite completa pasan.
- [x] `./scripts/verify_paso.sh PASO_S05_01A` retorna exit 0.
