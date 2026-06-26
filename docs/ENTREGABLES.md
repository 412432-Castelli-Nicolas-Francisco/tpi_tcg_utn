# Entregables — Mapa de cumplimiento

Ubicación exacta de cada entregable obligatorio del TPI y de los requerimientos no
funcionales evaluables. Pensado para que el evaluador encuentre cada pieza rápido.

---

## Entregables obligatorios

| # | Entregable | Ubicación | Estado |
|---|---|---|---|
| 1 | **Código fuente en Git** | `BE/` (Spring Boot · Java 21), `FE/` (Angular) | ✅ |
| 2 | **README** con instalación, ejecución local, stack y **diagrama de arquitectura** | [`README.md`](../README.md) (diagrama Mermaid incluido) | ✅ |
| 3 | **Script SQL — esquema completo** | [`docs/05-referencia-tecnica/SCHEMA_BD.sql`](05-referencia-tecnica/SCHEMA_BD.sql) (38 tablas) | ✅ |
| 4 | **Migraciones versionadas** | `BE/src/main/resources/db/migration/` (Flyway V1..V58) | ✅ |
| 5 | **Seed data (datos de ejemplo)** | `BE/src/main/resources/seed/cards.json` + `CardSeedRunner`, `StarterDeckSeedRunner`, `V12__seed_cards.sql`, `V55__e2e_test_user.sql`, `V58__seed_collectible_cards.sql` | ✅ |
| 6 | **Especificación de API REST (Swagger/OpenAPI)** | UI: `http://localhost:8088/swagger-ui/index.html` · JSON: `/v3/api-docs` · metadata en `OpenApiConfig.java` · contratos en [`CONTRATOS_API.md`](05-referencia-tecnica/CONTRATOS_API.md) | ✅ |
| 7 | **Decisiones de diseño justificadas** | [`docs/05-referencia-tecnica/PATRONES_DISENO.md`](05-referencia-tecnica/PATRONES_DISENO.md) (+ `PATRON_CARD_HANDLER.md`, `PATRONES_REDIS.md`) | ✅ |
| 8 | **Manual de despliegue** | [`docs/07-infraestructura/MANUAL_DESPLIEGUE.md`](07-infraestructura/MANUAL_DESPLIEGUE.md) (deploy real HTTP:80) | ✅ |
| 9 | **Reporte de cobertura JaCoCo** | Se genera con `cd BE && ./mvnw test` → `BE/target/site/jacoco/index.html`. Cómo: [`TESTING_Y_COBERTURA.md`](05-referencia-tecnica/TESTING_Y_COBERTURA.md) | ✅ |

---

## Requerimientos no funcionales evaluables

| RNF | Qué pide | Dónde se cumple |
|---|---|---|
| **RNF-01** Rendimiento | Optimización | Redis (caché/presencia), índices de BD, paginación de cartas |
| **RNF-02** Calidad de código | Buenas prácticas, componentes nombrados del motor | `DamageCalculator`, `StatusEffectManager`, `VictoryConditionChecker`, `RuleValidator`, `TurnManager` en `BE/.../game/engine/` · Checkstyle/PMD en `pom.xml` |
| **RNF-03** Pruebas y cobertura | Unitarios ≥80% (≥90% críticos), integración por caso, E2E básico | [`TESTING_Y_COBERTURA.md`](05-referencia-tecnica/TESTING_Y_COBERTURA.md) · `GameEngineIntegrationTest` · `FE/e2e/full-flow.spec.ts` |
| **RNF-04** Diseño y patrones | Patrones de diseño aplicados | [`PATRONES_DISENO.md`](05-referencia-tecnica/PATRONES_DISENO.md) (State, Strategy, Factory, Observer, Command, Template Method, Card Handler) |
| **RNF-05** Seguridad | Auth, validación | JWT + refresh tokens + 2FA email · `SecurityConfig.java` · validación de DTOs |

---

## Documentación complementaria

| Tema | Documento |
|---|---|
| Índice general de docs | [`docs/INDICE.md`](INDICE.md) |
| Especificación funcional del producto | [`01-producto/ESPECIFICACION_PRODUCTO.md`](01-producto/ESPECIFICACION_PRODUCTO.md) |
| Stack tecnológico detallado | [`01-producto/TECNOLOGIAS.md`](01-producto/TECNOLOGIAS.md) |
| **Seguridad y autenticación** (login, JWT, 2FA, step-up por IP, sesión única, OAuth) | [`05-referencia-tecnica/SEGURIDAD_Y_AUTENTICACION.md`](05-referencia-tecnica/SEGURIDAD_Y_AUTENTICACION.md) |
| **Pagos con Mercado Pago** | [`05-referencia-tecnica/PAGOS_MERCADOPAGO.md`](05-referencia-tecnica/PAGOS_MERCADOPAGO.md) |
| **Diagramas** (ER, secuencia de login y de partida) | [`05-referencia-tecnica/DIAGRAMAS.md`](05-referencia-tecnica/DIAGRAMAS.md) |
| Testing y cobertura (JaCoCo, E2E) | [`05-referencia-tecnica/TESTING_Y_COBERTURA.md`](05-referencia-tecnica/TESTING_Y_COBERTURA.md) |
| Esquema y tablas de BD (38 tablas) | [`05-referencia-tecnica/BD_Y_TABLAS.md`](05-referencia-tecnica/BD_Y_TABLAS.md) · [`SCHEMA_BD.sql`](05-referencia-tecnica/SCHEMA_BD.sql) |
| Contratos de API REST | [`05-referencia-tecnica/CONTRATOS_API.md`](05-referencia-tecnica/CONTRATOS_API.md) |
| Detalles del motor de juego | [`05-referencia-tecnica/GAME_ENGINE_DETALLES.md`](05-referencia-tecnica/GAME_ENGINE_DETALLES.md) |
| Protocolo WebSocket (tiempo real) | [`05-referencia-tecnica/PROTOCOLO_WEBSOCKET.md`](05-referencia-tecnica/PROTOCOLO_WEBSOCKET.md) |
| Reglas del juego (set XY1) | [`06-reglas-juego/REGLAS_INDEX.md`](06-reglas-juego/REGLAS_INDEX.md) |
| Gateway local / monitoreo | [`07-infraestructura/GATEWAY_LOCAL.md`](07-infraestructura/GATEWAY_LOCAL.md) · [`05-referencia-tecnica/MONITOREO.md`](05-referencia-tecnica/MONITOREO.md) |
