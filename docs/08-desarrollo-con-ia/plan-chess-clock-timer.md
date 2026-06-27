# Plan: Chess Clock Timer (estilo Pokémon TCG Live)

## Objetivo

Reemplazar el timer visual por turno (90s, solo FE) por un **reloj acumulativo por jugador**
con enforcement real: cada jugador tiene un presupuesto total (~25 min), el reloj solo corre
en su turno, y al llegar a 0 pierde la partida de forma inmediata.

---

## Arquitectura general

```
┌─────────────────────────────────────────────────────────┐
│  BE (fuente de verdad del tiempo)                       │
│                                                         │
│  GameContext                                            │
│  ├── playerTimeRemainingMs: Map<Long, Long>             │
│  │     Saldo restante en ms por jugador                 │
│  └── turnTimerStartedAt: Instant                        │
│        Momento en que el turno actual comenzó           │
│                                                         │
│  Al iniciar turno (DrawPhaseState):                     │
│    turnTimerStartedAt = Instant.now()                   │
│                                                         │
│  Al terminar turno (EndPhaseState):                     │
│    elapsed = now - turnTimerStartedAt                   │
│    playerTimeRemainingMs[currentPlayer] -= elapsed      │
│    si saldo < 0 → forzar GAME_OVER (timeout)            │
│                                                         │
│  GameStateDTO expone:                                   │
│    turnTimerStartedAt: Instant                          │
│    myTimeRemainingMs: Long   (sanitizado por jugador)   │
│    oppTimeRemainingMs: Long                             │
└─────────────────────────────────────────────────────────┘
              │  WebSocket snapshot
              ▼
┌─────────────────────────────────────────────────────────┐
│  FE (presentación + trigger de timeout)                 │
│                                                         │
│  game-board.component.ts                               │
│  ├── myTimeLeft = signal(TOTAL_MS)                      │
│  ├── oppTimeLeft = signal(TOTAL_MS)  (estático)         │
│  └── _chessTimer: setInterval cada 100ms               │
│        Si es mi turno: resta tiempo transcurrido        │
│        Si llega a 0: emite ActionType.TIMEOUT           │
│                                                         │
│  turn-pill muestra:                                     │
│    Mi saldo (cuenta regresiva si es mi turno)           │
│    Saldo rival (estático, se actualiza en snapshot)     │
└─────────────────────────────────────────────────────────┘
```

---

## Cambios en BE

### 1. `GameContext.java`

```java
// Agregar campos
private Map<Long, Long> playerTimeRemainingMs;  // playerId → ms restantes
private Instant turnTimerStartedAt;              // cuándo empezó el turno actual

// Inicializar en GameCreationServiceImpl al crear la partida:
.playerTimeRemainingMs(new HashMap<>(Map.of(
    player1Id, TURN_BUDGET_MS,   // 25 * 60 * 1000 = 1_500_000
    player2Id, TURN_BUDGET_MS
)))
```

Constante recomendada: `TURN_BUDGET_MS = 1_500_000L` (25 minutos).

---

### 2. `DrawPhaseState.java` — inicio de turno

```java
// En onEnter(), después de setTurnNumber():
context.setTurnTimerStartedAt(Instant.now());
```

> El campo `turnStartedAt` actual puede renombrarse a `turnTimerStartedAt` o mantenerse ambos.

---

### 3. `EndPhaseState.java` — fin de turno (deducir tiempo)

```java
// Al final de onEnter() o al inicio de la transición:
private void deductTurnTime(GameContext context) {
    Instant start = context.getTurnTimerStartedAt();
    if (start == null) return;

    long elapsed = Duration.between(start, Instant.now()).toMillis();
    Long playerId = context.getCurrentTurnPlayerId();
    Map<Long, Long> timers = context.getPlayerTimeRemainingMs();

    long remaining = timers.getOrDefault(playerId, 0L) - elapsed;
    timers.put(playerId, remaining);

    if (remaining <= 0) {
        // Timeout: el jugador activo pierde
        context.setFinished(true);
        context.setWinnerId(context.getOpponentId(playerId));
        context.setLoserId(playerId);
        context.setEndReason("TIMEOUT");
        context.publishEvent(buildTimeoutEvent(context, playerId));
    }
}
```

---

### 4. `GameStateDTO.java` — exponer saldos (sanitizado)

```java
// Agregar campos
private Long myTimeRemainingMs;    // saldo del viewer (calculado en sanitizeForPlayer)
private Long oppTimeRemainingMs;   // saldo del rival
private Instant turnTimerStartedAt;

// En sanitizeForPlayer():
Long myRemaining = ctx.getPlayerTimeRemainingMs()
    .getOrDefault(viewerId, TURN_BUDGET_MS);
Long oppRemaining = ctx.getPlayerTimeRemainingMs()
    .getOrDefault(ctx.getOpponentId(viewerId), TURN_BUDGET_MS);

return dto.toBuilder()
    .myTimeRemainingMs(myRemaining)
    .oppTimeRemainingMs(oppRemaining)
    .turnTimerStartedAt(ctx.getTurnTimerStartedAt())
    .build();
```

> Nota: los saldos son relativos al viewer, no exponer el mapa completo.

---

### 5. Nuevo `ActionType` — `TIMEOUT`

```java
// ActionType.java
TIMEOUT("TIMEOUT"),

// MainPhaseState.java y AttackPhaseState.java — handleAction():
case TIMEOUT -> handleTimeout(context, action);

private void handleTimeout(GameContext context, GameAction action) {
    Long playerId = action.playerId();
    // Validar que efectivamente su saldo sea <= 0 (evitar abuso)
    long remaining = context.getPlayerTimeRemainingMs()
        .getOrDefault(playerId, Long.MAX_VALUE);
    if (remaining > 5_000) {  // margen de 5 segundos para latencia
        context.setLastResult(GameActionResult.failure("Time not expired"));
        return;
    }
    context.setFinished(true);
    context.setWinnerId(context.getOpponentId(playerId));
    context.setLoserId(playerId);
    context.setEndReason("TIMEOUT");
    context.publishEvent(buildTimeoutEvent(context, playerId));
    context.setLastResult(GameActionResult.success(List.of()));
}
```

---

### 6. `GameSnapshot` — persistencia

```java
// GameSnapshot.java: agregar los nuevos campos para que sobrevivan reinicios del BE
private Map<Long, Long> playerTimeRemainingMs;
private Instant turnTimerStartedAt;
```

Verificar que `GameSnapshotService` los incluya en el save/load.

---

## Cambios en FE

### 1. `game.models.ts`

```typescript
export interface GameStateDTO {
  // ...campos existentes...

  // Reemplaza turnStartedAt (ya existente):
  turnTimerStartedAt: string | null;

  // Nuevos:
  myTimeRemainingMs: number;   // saldo en ms del jugador que mira
  oppTimeRemainingMs: number;  // saldo del rival
}
```

---

### 2. `game-board.component.ts` — chess clock

```typescript
static readonly TOTAL_BUDGET_MS = 25 * 60 * 1000;

readonly myTimeLeftMs  = signal(GameBoardComponent.TOTAL_BUDGET_MS);
readonly oppTimeLeftMs = signal(GameBoardComponent.TOTAL_BUDGET_MS);

// Señales derivadas para display
readonly myTimeLeftSec  = computed(() => Math.ceil(this.myTimeLeftMs() / 1000));
readonly oppTimeLeftSec = computed(() => Math.ceil(this.oppTimeLeftMs() / 1000));

private _chessTimerHandle: ReturnType<typeof setInterval> | null = null;
private _lastSnapshotMs = 0; // ms restantes según último snapshot

// En constructor, reemplazar effect del timer actual:
effect(() => {
  const state = this.gameState();
  if (!state) return;

  // Actualizar saldos desde snapshot
  this.myTimeLeftMs.set(state.myTimeRemainingMs ?? GameBoardComponent.TOTAL_BUDGET_MS);
  this.oppTimeLeftMs.set(state.oppTimeRemainingMs ?? GameBoardComponent.TOTAL_BUDGET_MS);

  // Reiniciar reloj si es mi turno
  this._restartChessClock(state);
});

private _restartChessClock(state: GameStateDTO): void {
  if (this._chessTimerHandle) {
    clearInterval(this._chessTimerHandle);
    this._chessTimerHandle = null;
  }

  const isMyTurn = state.currentTurnPlayerId === this.myUserId();
  if (!isMyTurn || !state.turnTimerStartedAt || state.finished) return;

  const snapshotMs   = state.myTimeRemainingMs ?? GameBoardComponent.TOTAL_BUDGET_MS;
  const turnStartedMs = new Date(state.turnTimerStartedAt).getTime();

  const tick = (): void => {
    const elapsed = Date.now() - turnStartedMs;
    const left    = Math.max(0, snapshotMs - elapsed);
    this.myTimeLeftMs.set(left);

    if (left === 0) {
      clearInterval(this._chessTimerHandle!);
      this._chessTimerHandle = null;
      this.onAction({ type: ActionType.TIMEOUT });
    }
  };

  tick();
  this._chessTimerHandle = setInterval(tick, 200); // 200ms para fluidez
}
```

---

### 3. Turn pill — mostrar ambos relojes

```html
<div slot="turn-pill" class="turn-pill" aria-live="polite">
  <!-- Reloj rival (estático, se actualiza en snapshot) -->
  <span class="turn-pill__clock turn-pill__clock--opp"
        [class.turn-pill__clock--warn]="oppTimeLeftSec() <= 60">
    {{ oppTimeLeftSec() | timerPipe }}
  </span>

  <span class="turn-pill__sep">|</span>
  <span class="turn-pill__t">Turn {{ gameState()?.turnNumber ?? 0 }}</span>
  <span class="turn-pill__sep">|</span>

  <!-- Mi reloj (cuenta si es mi turno) -->
  <span class="turn-pill__clock turn-pill__clock--me"
        [class.turn-pill__clock--warn]="myTimeLeftSec() <= 60"
        [class.turn-pill__clock--crit]="myTimeLeftSec() <= 20">
    {{ myTimeLeftSec() | timerPipe }}
  </span>
</div>
```

#### `TimerPipe` (nuevo pipe)

```typescript
// timer.pipe.ts
transform(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
  const s = (totalSeconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}
```

---

### 4. `game-over-modal` — motivo TIMEOUT

```typescript
// Mostrar mensaje específico si endReason === 'TIMEOUT'
// El modal ya recibe reason: string, solo agregar el texto en el template:
@if (reason === 'TIMEOUT') {
  <p>El tiempo de juego se agotó.</p>
}
```

---

## Orden de implementación

| # | Tarea | Archivos |
|---|-------|---------|
| 1 | Constante budget + init en creación de partida | `GameCreationServiceImpl.java`, `GameContext.java` |
| 2 | Deducir tiempo al finalizar turno | `EndPhaseState.java` |
| 3 | DTO sanitizado con saldos | `GameStateDTO.java` |
| 4 | ActionType TIMEOUT + handler | `ActionType.java`, `MainPhaseState.java`, `AttackPhaseState.java` |
| 5 | Persistencia en snapshot | `GameSnapshot.java`, `GameSnapshotService.java` |
| 6 | FE: modelos actualizados | `game.models.ts` |
| 7 | FE: chess clock en game-board | `game-board.component.ts` |
| 8 | FE: TimerPipe | `timer.pipe.ts` |
| 9 | FE: turn-pill con ambos relojes | `game-board.component.html`, `game-board.component.scss` |
| 10 | FE: game-over TIMEOUT mensaje | `game-over-modal.component.ts` |

---

## Consideraciones

- **Latencia**: El margen de 5 segundos en el handler TIMEOUT del BE absorbe la latencia de red.
- **Reconexión**: Al reconectarse, el FE recalcula el saldo dinámicamente desde `turnTimerStartedAt` + `myTimeRemainingMs` del snapshot → no pierde tiempo.
- **Spectators**: Los espectadores reciben ambos saldos visibles (sin sanitización diferencial para ellos).
- **Presupuesto ajustable**: `TURN_BUDGET_MS` como constante en el BE facilita ajustarlo sin recompilación si se mueve a config.
- **Timer visual actual**: El campo `turnStartedAt` existente puede renombrarse a `turnTimerStartedAt` en este mismo cambio para no romper dos veces el contrato DTO.
