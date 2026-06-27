# Testing y Cobertura — Codemon TCG

Estrategia de pruebas del proyecto y cómo generar el **reporte de cobertura
JaCoCo** (entregable obligatorio).

---

## 1. Niveles de prueba

| Nivel | Stack | Dónde |
|---|---|---|
| Unitario (backend) | JUnit 5 · Mockito | `BE/src/test/.../**Test.java` |
| Integración (backend) | JUnit 5 · Testcontainers (PostgreSQL real) | `BE/src/test/.../*IntegrationTest.java` |
| Unitario (frontend) | Jasmine · Karma (`ng test`) | `FE/src/**/*.spec.ts` |
| E2E (frontend) | Playwright (Chromium headless) | `FE/e2e/*.spec.ts` |

---

## 2. Backend — tests + cobertura JaCoCo

```bash
cd BE

# Corre todos los tests (unitarios + integración) y genera el reporte JaCoCo.
# El goal `report` está enlazado a la fase `test`, así que con esto alcanza.
./mvnw test

# Abrir el reporte de cobertura
open target/site/jacoco/index.html      # macOS
# xdg-open target/site/jacoco/index.html  # Linux
```

El reporte HTML queda en `BE/target/site/jacoco/index.html` (con `jacoco.xml` y
`jacoco.csv` en la misma carpeta para integración con CI).

### Exclusiones de cobertura
Se excluyen del cómputo las capas sin lógica de negocio: `dto`, `entity`, `config`,
`seed`, `metrics`, `jobs`, `exception` y el handler de OAuth2 (ver `jacoco-maven-plugin`
en `BE/pom.xml`).

### Componentes con cobertura exigida (RNF-03)
Los componentes críticos del motor de juego deben superar el 90%:
`DamageCalculator`, `StatusEffectManager`, `VictoryConditionChecker`,
`RuleValidator`, `TurnManager` (validación de reglas y gestión de turno).

---

## 3. Backend — tests de integración por caso (RNF-03)

`GameEngineIntegrationTest` cubre, a nivel integración, los casos exigidos por la
consigna:

| Caso | Método de test |
|---|---|
| Partida completa | `fullPveGame_setupToGameOver_withoutExceptions` |
| Mulligan múltiple | `mulliganMultiple_opponentDrawsExtraCards` |
| Evolución | `evolution_basicToStage1_appliesAndResetsStatus` |
| Knockout | `knockout_attackerKOsDefender_takesPrizeAndReplaces` |
| Victoria por premios | `victoryByPrizes_lastPrizeTaken_gameFinished` |
| Victoria por sin-banca | `victoryByKnockout_noBenchedPokemon_opponentWins` |

```bash
# Correr solo la suite de integración del motor
cd BE && ./mvnw test -Dtest=GameEngineIntegrationTest
```

---

## 4. Frontend — unitarios y E2E

```bash
cd FE

# Tests unitarios (Angular / Karma)
npm test

# E2E (Playwright). Requiere el stack levantado en http://localhost:8088
npm run e2e:install     # una vez: instala Chromium
npm run e2e             # corre todos los specs E2E
```

### E2E del flujo completo (RNF-03)
`FE/e2e/full-flow.spec.ts` cubre el flujo end-to-end: **crear mazo → unirse a
partida PvE → ejecutar un turno**. Notas de diseño:

- Se auto-limpia los mazos E2E previos vía API antes de crear (evita el tope de
  mazos por usuario al repetir corridas).
- Corre con `workers: 1` (el usuario E2E es single-session) y `retries: 1`.
- Verificado estable con `npx playwright test e2e/full-flow.spec.ts --repeat-each=3`.

---

## 5. Resumen de comandos

| Quiero… | Comando |
|---|---|
| Tests backend + cobertura JaCoCo | `cd BE && ./mvnw test` |
| Ver reporte de cobertura | abrir `BE/target/site/jacoco/index.html` |
| Tests unitarios frontend | `cd FE && npm test` |
| E2E frontend | `cd FE && npm run e2e` |
| Solo integración del motor | `cd BE && ./mvnw test -Dtest=GameEngineIntegrationTest` |
