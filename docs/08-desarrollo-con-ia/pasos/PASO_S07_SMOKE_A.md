---
id: PASO_S07_SMOKE_A
equipo: C
bloque: 7
dep: [PASO_S07_01, PASO_S07_02, PASO_S05_04, PASO_S06_01]
siguiente: PASO_S07_SMOKE
Estado actual: Done!
context_files:
  - GLOSARIO.md
  - CONVENCIONES.md
  - docs/08-desarrollo-con-ia/PLAN_MOTOR_JUEGO_3.md
outputs:
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/lobby/controller/RoomController.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/lobby/controller/MatchmakingController.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/lobby/dto/RoomResponse.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/lobby/dto/QueueStatusResponse.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/lobby/dto/JoinRoomRequest.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/lobby/service/MatchmakingService.java
  - BE/src/test/java/ar/edu/utn/frc/tup/piii/lobby/MatchmakingIntegrationTest.java
---

# PASO S7.SMOKE_A — Alineación SMOKE: rutas, DTOs y eventos WebSocket
**Bloque:** 7 | **Equipo:** C | **Dificultad:** 🟡 | **Tiempo:** 1–2 h

## Navegación
← **Anterior:** [PASO_S07_02.md](PASO_S07_02.md)
→ **Siguiente:** [PASO_S07_SMOKE.md](PASO_S07_SMOKE.md) — GATE 3 + GATE 4

---

## Por qué existe este paso

PASO_S07_SMOKE define el contrato exacto de los endpoints de salas y matchmaking. Las implementaciones de PASO_S07_01 y PASO_S07_02 usaron rutas y nombres de campos que no coincidían con ese contrato. Este sub-paso cierra las brechas sin modificar PASO_S07_SMOKE.

---

## Brechas identificadas y correcciones aplicadas

| Gap | Archivo | SMOKE esperaba | Implementación anterior | Corrección |
|-----|---------|----------------|------------------------|------------|
| G-01 | `RoomController.java` | `POST /api/rooms`, `POST /api/rooms/{code}/join` | `POST /api/games/rooms/create`, `POST /api/games/rooms/join` | `@RequestMapping("/rooms")`, join con `@PathVariable code` |
| G-02 | `MatchmakingController.java` | `POST /api/matchmaking/queue`, `GET /api/matchmaking/status` | `POST /api/games/queue/join`, `GET /api/games/queue/status` | `@RequestMapping("/matchmaking")`, `@PostMapping("/queue")` |
| G-03 | `RoomResponse.java` | campo `"code"` en JSON | campo `"roomCode"` | renombrar campo a `code` |
| G-04 | `QueueStatusResponse.java` | `"matched":true` tras encontrar rival | campo `matched` inexistente | agregar campo `boolean matched` |
| G-05 | `MatchmakingService.java` | `"eventType"` en MATCH_FOUND y QUEUE_TIMEOUT | Map con clave `"type"` | usar clave `"eventType"` + estructura canónica del GLOSARIO |
| G-06 | `RoomService.java` | `"eventType"` en ROOM_READY | ya usaba `"eventType"` | sin cambio (ok) |
| G-07 | test | `MatchmakingIntegrationTest` faltaba | no existía | crear test de flujo completo |

---

## Cambios realizados

### RoomController — G-01

```java
// Antes
@RequestMapping("/games/rooms")
@PostMapping("/create")   → crea sala
@PostMapping("/join")     → body tenía roomCode + deckId

// Después
@RequestMapping("/rooms")
@PostMapping              → crea sala (body: { deckId })
@PostMapping("/{code}/join")  → code en path, body: { deckId }
```

### MatchmakingController — G-02

```java
// Antes
@RequestMapping("/games/queue")
@PostMapping("/join")   → retornaba QueueEntry
@DeleteMapping          → sin path

// Después
@RequestMapping("/matchmaking")
@PostMapping("/queue")  → retorna QueueStatusResponse con queued=true
@DeleteMapping("/queue")
```

El join llama a `matchmakingService.joinQueue()` + `getStatus()` para devolver `{ queued: true, ... }`.

### RoomResponse — G-03

```java
// Antes
String roomCode

// Después
String code
```

### QueueStatusResponse — G-04

```java
// Antes
record QueueStatusResponse(boolean queued, int position, int secondsWaiting, Long gameId)

// Después
record QueueStatusResponse(boolean queued, int position, int secondsWaiting, Long gameId, boolean matched)
```

`getStatus()` en `MatchmakingService` devuelve `matched=true` cuando el `QueueEntry` tiene status `"MATCHED"`.

### MatchmakingService — G-05

```java
// Antes — MATCH_FOUND
Map.of("type", "MATCH_FOUND", "gameId", ..., "timestamp", ...)

// Después — estructura canónica GLOSARIO §4
Map.of("eventType", "MATCH_FOUND", "gameId", ..., "timestamp", ...,
       "payload", Map.of("gameId", ...), "private", true, "privateTargetUserId", userId)
```

Mismo fix para `QUEUE_TIMEOUT`.

### JoinRoomRequest — G-01 (derivado)

```java
// Antes
record JoinRoomRequest(String roomCode, Long deckId)

// Después — code viene por @PathVariable
record JoinRoomRequest(Long deckId)
```

---

## Definition of Done — GATE 3 + GATE 4 (pre-SMOKE)

- [x] `POST /api/rooms` crea sala → responde `{ code: "XXXXXX", status: "WAITING", gameId: null }`
- [x] `POST /api/rooms/{code}/join` une segundo jugador → responde `{ gameId: <id> }`
- [x] `POST /api/matchmaking/queue` → responde `{ queued: true, matched: false, ... }`
- [x] `GET /api/matchmaking/status` → responde `{ matched: true }` después de match
- [x] Evento MATCH_FOUND tiene campo `eventType` (no `type`) — formato canónico GLOSARIO §4
- [x] Evento QUEUE_TIMEOUT tiene campo `eventType` (no `type`)
- [x] Evento ROOM_READY ya tenía `eventType` — sin cambio
- [x] `MatchmakingIntegrationTest`: flujo join → findMatches → getStatus matched=true — **28/28 tests pasan**
- [x] Tests existentes RoomServiceTest (14), MatchmakingServiceTest (12) siguen en verde

---

## Verificación

```bash
./mvnw test -Dtest="RoomServiceTest,MatchmakingServiceTest,MatchmakingIntegrationTest"
# Expected: Tests run: 28, Failures: 0
```

Una vez completado: ejecutar `./scripts/verify_paso.sh PASO_S07_SMOKE` con Docker activo.

---

## Referencia de contratos (PLAN_MOTOR_JUEGO_3.md §8 — WebSocket STOMP)

Estructura canónica de todos los eventos:
```json
{
  "eventType": "SCREAMING_SNAKE_CASE",
  "gameId": 42,
  "timestamp": "2026-05-06T15:00:00Z",
  "payload": {},
  "private": false,
  "privateTargetUserId": null
}
```
