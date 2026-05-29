---
id: PASO_S07_01A
equipo: C
dep: [PASO_S07_01]
estado: Done!
fecha_cierre: 2026-05-29
context_files:
  - PLAN_MOTOR_JUEGO_3.md  (secciones 1.3, 8-WebSocket, 8-Redis)
  - SCHEMA_BD.sql           (bloque V8)
  - CONVENCIONES.md
---

# PASO_S07_01A — Restricciones de PLAN_MOTOR_JUEGO_3 para Salas Privadas

## Por qué existe este sub-paso

`PASO_S07_01` define QUÉ construir pero no incluye las restricciones
arquitectónicas que introdujo `PLAN_MOTOR_JUEGO_3.md`:

- Lock distribuido Redis para el join simultáneo de dos jugadores
- Formato canónico del evento WebSocket al crear la partida
- Cómo extender `GameCreationServiceImpl` para `matchType=ROOM`

Este archivo actúa como guía de referencia obligatoria — **NO** como prompt
de implementación. El agente debe cargarlo junto con `PASO_S07_01.md` antes
de ejecutar la tarea.

---

## Restricciones de PLAN_MOTOR_JUEGO_3 aplicables

### Lock distribuido (sección 1.3)

Clave Redis: `{env}:lock:room:{roomCode}` · TTL sugerido: 10 s

Usar en `joinRoom()` para evitar que dos jugadores simultáneos generen dos
`Game` a la vez. El lock debe estar liberado siempre en el bloque `finally`.

```java
Lock lock = lockRegistry.obtain(env + ":lock:room:" + roomCode);
lock.lock();
try {
    // lógica de join + creación de Game
} finally {
    lock.unlock();
}
```

Inyectar `LockRegistry lockRegistry` en `RoomService` por constructor
(no `@Autowired` en campo).

### Evento WebSocket (sección 8 — canales canónicos)

Canal: `/topic/room/{roomCode}`

Estructura del evento al crear la partida:

```json
{
  "eventType": "ROOM_READY",
  "roomCode":  "AB7K2X",
  "gameId":    42,
  "timestamp": "2026-05-28T15:00:00Z",
  "payload":   { "player1Id": 1, "player2Id": 2 }
}
```

Usar `SimpMessagingTemplate.convertAndSend("/topic/room/" + roomCode, payload)`.
`SimpMessagingTemplate` ya está disponible en el contexto Spring (registrado por
`WebSocketConfig`). Inyectarlo por constructor en `RoomService`.

### Extensión de GameCreationServiceImpl para ROOM

El flujo ROOM es P vs P (sin bot). Los dos jugadores son humanos.

`GameCreationServiceImpl.createGame()` actualmente lanza `501 Not Implemented`
para cualquier `matchType` distinto de `PVE`. Se debe agregar una rama para
`"ROOM"` que:

1. No resuelva ningún bot ni mazo de inicio.
2. Reciba `player2Id` y `player2DeckId` desde el request (no del bot).
3. Persista `Game` con:
   - `matchType = "ROOM"`
   - `roomCode  = request.roomCode()` (campo nuevo en `CreateGameRequest`)
   - `player1Id`, `player1DeckId`, `player2Id`, `player2DeckId`
   - `status    = "ACTIVE"`
4. Llame a `gameEngine.initializeGame(gameId, p1Id, p2Id, "ROOM", p1Cards, p2Cards)`.

`expandDeck(deckId)` ya existe como método privado — reutilizarlo para ambos jugadores.

`CreateGameRequest` necesita dos campos adicionales (opcionales para PVE):
- `Long player2Id`
- `Long player2DeckId`
- `String roomCode`

### Convenciones de CONVENCIONES.md aplicables a este paso

- Inyección por constructor — NO `@Autowired` en campo en `RoomService` ni `RoomController`
- `@Transactional` en `createRoom()`, `joinRoom()`, `cancelRoom()`, `cleanupExpiredRooms()`
- `@Slf4j` para logging
- `@Scheduled(fixedRate = 60000)` requiere `@EnableScheduling` en alguna `@Configuration`
  (verificar que esté habilitado en el proyecto antes de implementar)
- `RoomService` es `@Service` Spring — vive en paquete `lobby/service/`, NO en `game/engine/`
- Todo el código en inglés

---

## Definition of Done

- [x] `V8__rooms.sql` migration ejecuta sin error al arrancar
- [x] `GameRoom` y `GameRoomPlayer` persisten y recuperan correctamente
- [x] `createRoom()` genera código de exactamente 6 chars `[A-Z0-9]`, único (reintenta hasta 5 veces)
- [x] `joinRoom()` con Redis lock — no genera dos `Game` cuando dos jugadores se unen simultáneamente
- [x] `joinRoom()` con 2 jugadores → `Game` creado con `status=ACTIVE` y `roomCode` seteado
- [x] `joinRoom()` código expirado → `ResponseStatusException(410 Gone)`
- [x] `joinRoom()` código inexistente → `ResponseStatusException(404 Not Found)`
- [x] `cancelRoom()` por creador → 200 OK
- [x] `cancelRoom()` por no-creador → `ResponseStatusException(403 Forbidden)`
- [x] `cleanupExpiredRooms()` marca `EXPIRED` las salas `WAITING` con `expires_at < NOW()`
- [x] WebSocket emite a `/topic/room/{code}` con formato canónico cuando el `Game` es creado
- [x] `RoomServiceTest` cubre los 6 casos del `PASO_S07_01` sin `@SpringBootTest`
- [x] Cobertura ≥ 80 % en `RoomService` — **95 % instrucciones / 90 % branches**
- [x] Ningún campo con `@Autowired` en `RoomService` ni `RoomController`
- [x] Todo el código en inglés

---

---

## Notas de implementación — 2026-05-29

### Decisiones concretas adoptadas

| Restricción del PLAN | Implementación real |
|---|---|
| Lock Redis `{env}:lock:room:{code}` | Clave `{profile}:lock:room:{roomCode}` — `profile` inyectado con `@Value("${spring.profiles.active:dev}")` |
| WS canal `/topic/room/{code}` | `SimpMessagingTemplate` inyectado por constructor en `RoomService` |
| Extensión de `GameCreationServiceImpl` | Rama `"ROOM"` con `switch` sobre `matchType`; `CreateGameRequest` extendido con 3 campos opcionales |
| `@EnableScheduling` requerido | Agregado a `AsyncConfig.java` (no existía en el proyecto) |

### Archivos modificados fuera del scope original del PASO

| Archivo | Motivo |
|---|---|
| `game/dto/CreateGameRequest.java` | Nuevos campos `player2Id`, `player2DeckId`, `roomCode` para flujo ROOM |
| `game/service/GameCreationServiceImpl.java` | Rama ROOM + refactor a `loadDeck()` helper + visibilidad `expandDeck()` a package-private |
| `shared/config/AsyncConfig.java` | `@EnableScheduling` agregado |
| `game/service/GameCreationServiceTest.java` | Constructor de `CreateGameRequest` actualizado a 6 args |

---

## Referencia de paquetes

```
BE/src/main/java/ar/edu/utn/frc/tup/piii/lobby/
  controller/RoomController.java
  dto/CreateRoomRequest.java
  dto/JoinRoomRequest.java
  dto/RoomResponse.java
  entity/GameRoom.java
  entity/GameRoomPlayer.java
  repository/GameRoomRepository.java
  repository/GameRoomPlayerRepository.java
  service/RoomService.java

BE/src/test/java/ar/edu/utn/frc/tup/piii/lobby/
  RoomServiceTest.java
```
