---
id: PASO_S08_02_A
parent: PASO_S08_02
tipo: referencias-plan-motor
---

# Referencias PLAN_MOTOR_JUEGO_3 para PASO_S08_02

## Inconsistencia resuelta (no modifica el PASO original)

El PASO_S08_02 dice "El REFRESH ya está en `VictoryConditionChecker.declareWinner()`".
En la implementación real, el REFRESH está en `MatchClosureAdapter.closeMatch()`
(capa adapter — correcto según arquitectura hexagonal). El core POJO no puede
llamar JDBC directamente. No requiere acción; el REFRESH funciona correctamente.

## Dependencias verificadas

| Dependencia | Estado | Ubicación |
|---|---|---|
| V11__views.sql (vista `leaderboard`) | ✅ EXISTS | `BE/src/main/resources/db/migration/V11__views.sql` |
| Índice único `idx_lb_user(user_id)` | ✅ EXISTS | Mismo archivo V11 |
| VictoryConditionChecker | ✅ EXISTS | `game/engine/service/VictoryConditionChecker.java` |
| MatchClosureAdapter con REFRESH | ✅ EXISTS | `game/persistence/MatchClosureAdapter.java` |
| Tabla `skill_ratings` (V7) | ✅ EXISTS | Solo actualizada para `matchType = QUEUE` |
| Tabla `games` (V9) | ✅ EXISTS | Campos: `player1_id`, `player2_id`, `winner_id`, `match_type`, `status`, `ended_at` |

## Estructura real de la vista `leaderboard` (V11)

```sql
SELECT
    u.id            AS user_id,
    u.username,
    COALESCE(sr.current_rating, u.skill_rating) AS skill_rating,
    COALESCE(sr.peak_rating, u.skill_rating)    AS peak_rating,
    u.wins, u.losses, u.draws,
    (u.wins + u.losses + u.draws)               AS total_games,
    CASE WHEN (u.wins + u.losses) > 0
         THEN ROUND((u.wins::numeric / (u.wins + u.losses)) * 100, 2)
         ELSE 0 END                              AS win_percentage
FROM users u
LEFT JOIN skill_ratings sr ON u.id = sr.user_id
WHERE u.email_verified = TRUE
ORDER BY skill_rating DESC, win_percentage DESC;
```

## Regla filter=pvp vs filter=all

- `filter=pvp` → solo usuarios que tienen entrada en `skill_ratings` (jugaron al menos una partida QUEUE).
  Query: `SELECT * FROM leaderboard WHERE user_id IN (SELECT user_id FROM skill_ratings)`
- `filter=all` → todos los usuarios verificados (leaderboard view sin filtro extra).
  `wins`/`losses` en la vista incluyen QUEUE + ROOM (MatchClosureAdapter los actualiza para ambos).

## División por cero — winRate en Java

```java
private double computeWinRate(int wins, int losses) {
    if (wins + losses == 0) return 0.0;
    return Math.round((wins * 100.0 / (wins + losses)) * 100.0) / 10000.0;
}
```

## Prefijo de URL — convención del proyecto

El proxy Angular (`proxy.conf.json`) reenvía `/api/*` → `http://localhost:8088/api/*`
sin reescribir el path. Los controladores del proyecto usan `/api/` como prefijo.

Los endpoints del leaderboard deben estar en:
- `GET /api/leaderboard`
- `GET /api/users/{id}/stats`
- `GET /api/users/{id}/recent-games`

Las URLs en el PASO_S08_02 (`/leaderboard`, etc.) son para curl directo contra
el puerto 8088 de prueba — sin `/api` solo cuando se toca el backend directamente.
El frontend siempre usa `${environment.apiUrl}/...` = `/api/...`.

## DOD adicional (PLAN_MOTOR_JUEGO_3)

- [ ] `winRate` nunca es `null` o `NaN` (guard división por cero)
- [ ] `filter=pvp` excluye usuarios sin entrada en `skill_ratings`
- [ ] `recentGames` retorna máximo 10 partidas con `status = 'FINISHED'`
- [ ] Índice único en vista materializada existe — verificar con `\d leaderboard`
- [ ] Ninguna clase nueva en `users/` usa `@Autowired` en campo — solo constructor injection
- [ ] Tests unitarios con Mockito puro (NO @SpringBootTest)
