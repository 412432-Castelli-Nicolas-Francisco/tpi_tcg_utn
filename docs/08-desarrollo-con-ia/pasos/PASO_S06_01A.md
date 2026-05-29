---
id: PASO_S06_01A
equipo: B
bloque: 6
dep: [PASO_S06_01]
siguiente: PASO_S07_01
Estado actual: Done!
context_files:
  - CONVENCIONES.md
  - GLOSARIO.md
  - PLAN_MOTOR_JUEGO_3.md
outputs:
  - FE/src/app/features/lobby/models/matchmaking.models.ts
  - FE/src/app/features/lobby/services/matchmaking.service.ts
  - FE/src/app/features/lobby/pages/lobby-play/lobby-play.component.ts
  - FE/src/app/features/lobby/pages/lobby-play/lobby-play.component.html
  - FE/src/app/features/lobby/pages/lobby-play/lobby-play.component.scss
  - FE/src/app/features/lobby/components/pve-mode/pve-mode.component.ts
  - FE/src/app/features/lobby/components/pve-mode/pve-mode.component.html
  - FE/src/app/features/lobby/components/pve-mode/pve-mode.component.scss
  - FE/src/app/features/lobby/components/ranked-mode/ranked-mode.component.ts
  - FE/src/app/features/lobby/components/ranked-mode/ranked-mode.component.html
  - FE/src/app/features/lobby/components/ranked-mode/ranked-mode.component.scss
  - FE/src/app/features/lobby/components/private-room/private-room.component.ts
  - FE/src/app/features/lobby/components/private-room/private-room.component.html
  - FE/src/app/features/lobby/components/private-room/private-room.component.scss
  - FE/src/app/app.routes.ts
---

# PASO S6.01A — Correcciones del Lobby UI (sub-paso de PASO_S06_01)
**Grupo legacy:** 3B — Frontend Features | **Equipo:** B | **Dificultad:** 🔴 | **Tiempo:** 3–4 h

## Navegación
← **Anterior:** [PASO_S06_01](PASO_S06_01.md) — Lobby UI (referencia)  
→ **Siguiente:** [PASO_S07_01](PASO_S07_01.md) — Backend matchmaking

---

## Por qué existe este sub-paso

PASO_S06_01 fue redactado con código de referencia que usa APIs obsoletas de Angular
y rutas que no coinciden con la estructura real del proyecto. Este paso corrige las
divergencias documentadas. **No modifica PASO_S06_01** — lo complementa.

---

## Divergencias corregidas respecto a PASO_S06_01

| # | Divergencia | Corrección aplicada |
|---|---|---|
| 1 | Paths: `pages/play/` | Usar `features/lobby/` (carpeta ya existe) |
| 2 | Templates: `*ngIf`, `*ngFor` | `@if`, `@for` (Angular 17+ control flow) |
| 3 | `@Output()`, `@Input()` | `output()`, `input()` de `@angular/core` |
| 4 | Constructor injection | `inject()` |
| 5 | Propiedades de clase como estado | `signal()` / `computed()` |
| 6 | Sin `ChangeDetectionStrategy` | `OnPush` en todos los componentes |
| 7 | `setInterval` raw en countdown | `timer()` + `takeUntilDestroyed(destroyRef)` |
| 8 | PvE llama `POST /api/matchmaking/pve` | `GameService.createGame()` (ya existe) |
| 9 | Ranked/Private sin patrón mock | `environment.useMocks` (igual que `DeckService`) |
| 10 | `event.type` en eventos WS | `event.eventType` (PLAN_MOTOR_JUEGO_3 §8) |
| 11 | `privateRoomEvents$` no definido | Un único `Signal<MatchmakingEvent | null>` con filtro |
| 12 | `play.component.ts` en `features/home` queda obsoleto | Eliminar; `/launcher/play` apunta al lobby |

---

## Contratos de modelos (`matchmaking.models.ts`)

```typescript
export type DifficultyLevel = 'EASY' | 'MEDIUM' | 'HARD';
export type MatchmakingMode = 'pve' | 'ranked' | 'private' | null;

export interface MatchmakingEvent {
  eventType: string;
  data: unknown;
}

export interface MatchFoundData {
  gameId: number;
  opponent: { username: string; rank?: string };
}

export interface RoomCodeResponse {
  code: string;
}

export interface QueueUpdateData {
  position: number;
  estimatedWaitTime: number;
}
```

`CreateGameResponse` se reutiliza desde `features/game/models/game.models.ts`.

---

## Contrato de `MatchmakingService`

```
startPve(deckId, difficulty) → delega a GameService.createGame()
findMatch(deckId)            → HTTP POST /api/matchmaking/ranked/queue (mock en Sprint 6)
cancelSearch()               → HTTP DELETE /api/matchmaking/ranked/queue (mock)
createRoom(deckId)           → HTTP POST /api/matchmaking/private/create (mock)
joinRoom(code, deckId)       → HTTP POST /api/matchmaking/private/join (mock)

readonly events: Signal<MatchmakingEvent | null>
  — alimentado por WS /user/queue/matchmaking (real) o timers mock
```

Mock de ranked (Sprint 6):
- Tras 1 s: `{ eventType: 'queue_position_update', data: { position: 1, estimatedWaitTime: 30 } }`
- Tras 4 s: `{ eventType: 'match_found', data: { gameId: 999, opponent: { username: 'BotPvP', rank: 'Silver' } } }`

Mock de private room create (Sprint 6):
- Inmediato: `{ code: 'ABC123' }`
- Tras 6 s: emite evento `{ eventType: 'opponent_joined', data: { gameId: 998 } }`

---

## Estructura de archivos

```
FE/src/app/features/lobby/
├── models/
│   └── matchmaking.models.ts
├── services/
│   └── matchmaking.service.ts
├── pages/
│   └── lobby-play/
│       ├── lobby-play.component.ts
│       ├── lobby-play.component.html
│       └── lobby-play.component.scss
└── components/
    ├── pve-mode/
    │   ├── pve-mode.component.ts
    │   ├── pve-mode.component.html
    │   └── pve-mode.component.scss
    ├── ranked-mode/
    │   ├── ranked-mode.component.ts
    │   ├── ranked-mode.component.html
    │   └── ranked-mode.component.scss
    └── private-room/
        ├── private-room.component.ts
        ├── private-room.component.html
        └── private-room.component.scss
```

---

## Cambios de routing

`app.routes.ts` — child `play` apunta al nuevo lobby:
```typescript
{
  path: 'play',
  loadComponent: () =>
    import('./features/lobby/pages/lobby-play/lobby-play.component')
      .then(m => m.LobbyPlayComponent),
}
```

`features/home/pages/play/` — eliminar completamente (4 archivos).

---

## Definition of Done

- [ ] `ng build --configuration development` sin errores (TypeScript strict)
- [ ] Ningún componente usa `*ngIf`, `*ngFor`, `@Input()`, `@Output()`, constructor injection, `ngClass`, `ngStyle`
- [ ] `ChangeDetectionStrategy.OnPush` en los 4 componentes
- [ ] Timer del countdown limpiado con `takeUntilDestroyed(destroyRef)` (sin leak)
- [ ] PvE inicia partida real vía `GameService.createGame()` y navega a `/game/:id`
- [ ] Ranked y Private funcionan con mocks (`environment.useMocks = false` por defecto; la lógica mock está en el servicio)
- [ ] Back button en cada sub-modo vuelve al selector de 3 modos
- [ ] `app.routes.ts` — `/launcher/play` apunta a `LobbyPlayComponent`
- [ ] `features/home/pages/play/` eliminado sin referencias huérfanas
- [ ] Tests unitarios pasan (`ng test --include="**/lobby/**"`)
- [ ] Verificación manual: checklist de 9 ítems de PASO_S06_01 satisfecho
