---
id: PASO_S05_04A
equipo: B
bloque: 5
dep: [PASO_S05_04]
siguiente: PASO_S05_SMOKE
context_files:
  - PASO_S05_04.md
  - docs/05-referencia-tecnica/PROTOCOLO_WEBSOCKET.md
  - docs/08-desarrollo-con-ia/PLAN_MOTOR_JUEGO_3.md
Estado actual: Done!
---

# PASO_S05_04A — Correcciones y referencias canónicas para implementar S05_04

> Sub-paso corrector. No modifica PASO_S05_04.md. Resuelve discrepancias detectadas
> al verificar el estado real del proyecto contra el paso original.

---

## 1. Corrección de paths

PASO_S05_04 declara outputs bajo `FE/src/app/game/` — **la ruta real del proyecto es**:

```
FE/src/app/features/game/
```

Todos los outputs se crean bajo `FE/src/app/features/game/`. La carpeta existe con `.gitkeep`.

---

## 2. Canal WebSocket privado canónico

PROTOCOLO_WEBSOCKET.md indica `/user/queue/game/${gameId}`.
**PLAN_MOTOR_JUEGO_3 §8 es la fuente de verdad** y define:

```
Suscripción privada → /user/queue/game   ← sin gameId en el path
```

Spring prefija `/user/{principal}/...` automáticamente en el broker.
El cliente Angular se suscribe a `/user/queue/game` (sin userId ni gameId).

---

## 3. Ruta Angular faltante

`app.routes.ts` no tiene ruta para el tablero de juego. Agregar **fuera del MainLayout**
(el tablero no usa topbar/sidebar):

```typescript
{
  path: 'game/:id',
  canActivate: [authGuard],
  loadComponent: () =>
    import('./features/game/pages/game-board/game-board.component')
      .then(m => m.GameBoardComponent),
}
```

---

## 4. Dependencias npm — ya instaladas, NO reinstalar

| Paquete | Versión | Uso |
|---|---|---|
| `@angular/cdk` | ^21.2.12 | drag & drop |
| `@stomp/stompjs` | ^7.3.0 | STOMP client |
| `sockjs-client` | ^1.6.1 | SockJS fallback |
| `@types/sockjs-client` | ^1.5.4 | tipos TS |

---

## 5. Contratos del backend verificados en este paso

### REST (GameController)

```
POST   /api/games                 body: { deckId, matchType, botDifficulty? }
GET    /api/games/{id}/state      → GameStateDTO sanitizado (por JWT)
POST   /api/games/{id}/action     body: { type, cardId?, targetInstanceId?, attackName?, extra? }
```

El `playerId` **siempre** se extrae del JWT en el backend. No incluir en el body.

### WebSocket STOMP

```
Endpoint:  environment.wsUrl  (/ws via proxy en dev, /ws en prod)
Auth:      connectHeaders: { Authorization: `Bearer ${token}` }
Público:   /topic/game/{gameId}
Privado:   /user/queue/game
Acciones:  /app/game/{gameId}/action
```

### ActionType enum (backend ActionType.java — 19 valores)

```
CONFIRM_DRAW | PLACE_ACTIVE | PLACE_BENCH | CONFIRM_SETUP |
PLAY_BASIC_POKEMON | EVOLVE_POKEMON | ATTACH_ENERGY |
PLAY_ITEM | PLAY_SUPPORTER | PLAY_STADIUM | PLAY_TOOL |
RETREAT | USE_ABILITY | DECLARE_ATTACK |
TAKE_PRIZE | REPLACE_ACTIVE_AFTER_KO | END_TURN | CONCEDE
```

### StatusCondition enum (backend StatusCondition.java)

```
POISONED | BURNED | PARALYZED | ASLEEP | CONFUSED
```

### GameStateDTO — estructura de respuesta de /api/games/{id}/state

`InPlayPokemon.maxHp` y `currentHp` son `int` (ya parseados por CardMapper).
El FE los recibe como `number`.

---

## 6. Nota sobre CardResponse.hp (cambio en merge aca62de)

`CardResponse.hp` cambió a `String` en `CardServiceImpl`.
Esto afecta **solo** a la capa de cartas (`/api/cards`), no al motor de juego.
`InPlayPokemon.maxHp` / `currentHp` son siempre `int` (parseados en `CardMapper`).
En `game.models.ts` declarar `maxHp: number; currentHp: number`.

---

## 7. Proxy de desarrollo

Verificar `FE/proxy.conf.json`. Si no existe, crearlo para reescribir `/ws`:

```json
{
  "/ws": {
    "target": "http://localhost:8088",
    "ws": true,
    "changeOrigin": true
  },
  "/api": {
    "target": "http://localhost:8088",
    "changeOrigin": true
  }
}
```

---

## Definition of Done (hereda de PASO_S05_04 + correcciones de este paso)

- [ ] Outputs bajo `FE/src/app/features/game/` (no `FE/src/app/game/`)
- [ ] Canal privado WebSocket: `/user/queue/game` (sin gameId)
- [ ] Ruta `/game/:id` registrada en `app.routes.ts` con `authGuard`
- [ ] `ng build` sin errores TypeScript strict
- [ ] `ngOnDestroy` llama `disconnect()` (sin memory leaks)
- [ ] Estado local NUNCA se modifica antes de recibir evento del servidor
- [ ] `environment.wsUrl` usado en WebSocketService (sin URL hardcodeada)
- [ ] Los 6 checks manuales de PASO_S05_04 §Verificación pasan en browser
