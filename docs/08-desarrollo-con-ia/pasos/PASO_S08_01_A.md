---
id: PASO_S08_01_A
parent: PASO_S08_01
equipo: C
bloque: 8
estado: Done!
dep: [PASO_S08_01 — infraestructura pre-existente en /shop/ y /cards/]
context_files:
  - PASO_S08_01.md
  - BD_Y_TABLAS.md
  - CONVENCIONES.md
  - PLAN_MOTOR_JUEGO_3.md
outputs:
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/booster/service/CardGenerationService.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/booster/service/BoosterPackService.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/booster/controller/BoosterPackController.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/booster/dto/OpenBoosterResult.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/booster/dto/CooldownStatusResponse.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/cards/dto/CollectionStatsResponse.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/cards/repository/CollectionStatsProjection.java
  - BE/src/test/java/ar/edu/utn/frc/tup/piii/booster/BoosterPackServiceTest.java
modificados:
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/cards/repository/UserCollectionRepository.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/cards/service/UserCollectionService.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/cards/service/UserCollectionServiceImpl.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/cards/controller/UserCollectionController.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/shared/config/SecurityConfig.java
---

# PASO_S08_01_A — Delta: sobres con cooldown Redis y stats de colección

## Por qué existe este sub-paso

El PASO_S08_01 define las clases a crear en `/booster/` y `/collection/`.
Al auditar el repositorio se encontró que entities, repositories y la lógica
de distribución de rareza ya existen en `/shop/entity/`, `/shop/repository/`
y `/cards/entity/`, `/cards/repository/`. Además, `UserCollectionController`
ya expone `GET /api/users/me/collection` y `/paged`.

Este sub-paso implementa exclusivamente el delta funcional real:
- Lógica de cooldown Redis (completamente ausente)
- Nuevos endpoints con rutas del PASO_S08_01
- Stats de colección via vista materializada
- Tests unitarios

## NO tocar

- Entities en `/shop/entity/` y `/cards/entity/`
- Repositories en `/shop/repository/` y `/cards/repository/`
- `ShopServiceImpl` (lógica de rareza y upsert de colección)
- `UserCollectionService` / `Impl` (excepto agregar `getStats`)
- Endpoints ya existentes en `UserCollectionController` y `ShopController`

## Infraestructura reutilizada

| Clase | Paquete actual | Rol en este paso |
|---|---|---|
| `BoosterPack` | `/shop/entity/` | Fuente del `rarityDistribution` JSON |
| `BoosterPackCard` | `/shop/entity/` | Pool de cartas por rareza |
| `UserBoosterPack` | `/shop/entity/` | Registro de apertura |
| `UserCollection` | `/cards/entity/` | Colección del usuario (constraint único) |
| `BoosterPackRepository` | `/shop/repository/` | Buscar pack por ID |
| `BoosterPackCardRepository` | `/shop/repository/` | `findByBoosterPackIdAndRarity()` |
| `UserBoosterPackRepository` | `/shop/repository/` | Guardar registro de apertura |
| `UserCollectionRepository` | `/cards/repository/` | `findByUserId()` para upsert |
| `CardRepository` | `/cards/repository/` | `findById()` y `count()` |
| `RedisKeyBuilder` | `/shared/redis/` | Construir clave `{env}:booster:cooldown:{userId}` |
| `CardResponse` | `/cards/dto/` | DTO de carta para respuesta |

## Redis key de cooldown

```
redisKeyBuilder.build("booster", "cooldown", userId.toString())
→ resultado: "{env}:booster:cooldown:{userId}"   (ej: "dev:booster:cooldown:42")
TTL: 86400 segundos (¡NO milisegundos!)
```

## Definition of Done

- [ ] `CardGenerationService.generate(pack)` retorna exactamente `pack.getCardsPerPack()` cartas
      respetando la distribución de rareza del JSON `rarity_distribution`
- [ ] `BoosterPackService.openBoosterPack()` verifica cooldown Redis ANTES de generar cartas
      — si la clave existe → lanza `ResponseStatusException(TOO_MANY_REQUESTS, "Ya abriste tu sobre hoy...")`
      — después de abrir → setea clave con TTL 86400s
- [ ] `BoosterPackService.getCooldownStatus()` retorna `available=true` si no hay clave Redis,
      `available=false` con `remainingSeconds` si existe
- [ ] `BoosterPackController` expone exactamente:
        `GET  /booster-packs`                           (sin auth)
        `POST /users/me/booster-packs/{id}/open`        (requiere auth)
        `GET  /users/me/booster-packs/cooldown`         (requiere auth)
- [ ] `UserCollectionService.getStats()` consulta la vista materializada `user_collection_stats`
      — NO recalcula en memoria
- [ ] `GET /api/users/me/collection/stats` responde con `CollectionStatsResponse`
- [ ] `SecurityConfig` incluye `/booster-packs` en `PUBLIC_PATHS`
- [ ] `BoosterPackServiceTest` pasa con ≥ 80% coverage sobre clases nuevas:
        — `openBoosterPack` → tamaño de lista == cardsPerPack
        — cooldown bloquea segunda apertura (HTTP 429)
        — cooldown Redis se setea con TTL 86400s post-apertura
        — `upsertCollection` incrementa `quantity` en carta ya existente
        — `getCooldownStatus` → `available=true` cuando no hay clave
        — `getCooldownStatus` → `remainingSeconds` correcto cuando hay clave
- [ ] Sin `@SpringBootTest` en `BoosterPackServiceTest` (Mockito puro)
- [ ] Build limpio: `./mvnw clean package -pl BE -q` sin errores

## Verificación end-to-end

```bash
TOKEN="eyJ..."

# 1. Lista packs (sin auth)
curl http://localhost:8088/booster-packs
# PASS: JSON array con al menos 1 pack

# 2. Primera apertura
curl -X POST http://localhost:8088/users/me/booster-packs/1/open \
  -H "Authorization: Bearer $TOKEN"
# PASS: {"cards":[...N cartas...],"nextCooldown":"..."}

# 3. Segunda apertura → cooldown
curl -X POST http://localhost:8088/users/me/booster-packs/1/open \
  -H "Authorization: Bearer $TOKEN"
# PASS: HTTP 429 con mensaje descriptivo

# 4. Estado cooldown
curl http://localhost:8088/users/me/booster-packs/cooldown \
  -H "Authorization: Bearer $TOKEN"
# PASS: {"available":false,"remainingSeconds":XXXX}

# 5. Colección actualizada
curl "http://localhost:8088/api/users/me/collection" \
  -H "Authorization: Bearer $TOKEN"
# PASS: lista con cartas del sobre

# 6. Stats de colección
curl http://localhost:8088/api/users/me/collection/stats \
  -H "Authorization: Bearer $TOKEN"
# PASS: {"uniqueCards":N,"totalCards":N,"totalInSet":XXXX,"completionPct":X.XX}

# 7. Tests
./mvnw test -pl BE -Dtest="BoosterPackServiceTest" -q
# PASS: BUILD SUCCESS, todos los casos
```
