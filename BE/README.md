# Backend — Codemon TCG API

Spring Boot 3.x · Java 21 · PostgreSQL · Redis · MinIO · WebSocket STOMP

## Estructura de dominios

```
src/main/java/ar/edu/utn/frc/tup/piii/
├── Application.java        ← Entry point Spring Boot
├── configs/                ← Configuración (SpringDoc, ModelMapper)
├── controllers/            ← REST Controllers (PingController de ejemplo)
└── dtos/
    └── common/             ← DTOs compartidos (ErrorApi)
```

> Los dominios de negocio se agregan por pasos (auth, cards, decks, game, lobby, etc.) respetando el paquete base `ar.edu.utn.frc.tup.piii`.

## Desarrollo local (sin Docker completo)

```bash
# Requisitos: Java 21, Maven 3.9+

# 1. Levantar solo la infraestructura necesaria
docker compose up postgres redis minio minio_setup -d

# 2. Correr la API en modo dev
./mvnw spring-boot:run -Dspring-boot.run.profiles=dev
# API disponible en http://localhost:8080
# Swagger: http://localhost:8080/swagger-ui.html

# 3. Correr todos los tests
./mvnw test

# 4. Ver reporte de cobertura
./mvnw test jacoco:report
open target/site/jacoco/index.html
```

## Cobertura mínima requerida

| Componente | Cobertura |
|---|---|
| Global | ≥ 80% |
| RuleValidator | ≥ 90% |
| DamageCalculator | ≥ 90% |
| StatusEffectManager | ≥ 90% |
| AuthService | ≥ 85% |
| PaymentService | ≥ 85% |

## Referencias

- [Contratos API](../docs/05-referencia-tecnica/CONTRATOS_API.md)
- [Schema BD](../docs/05-referencia-tecnica/SCHEMA_BD.sql)
- [Motor de juego — Parte 1](../docs/05-referencia-tecnica/GAME_ENGINE_DETALLES.md)
- [Motor de juego — Parte 2](../docs/05-referencia-tecnica/GAME_ENGINE_DETALLES_PARTE2.md)
- [Guía Equipo A](../docs/03-equipos/GUIA_EQUIPO_A.md)
- [Patrones de diseño](../docs/05-referencia-tecnica/PATRONES_DISENO.md)
