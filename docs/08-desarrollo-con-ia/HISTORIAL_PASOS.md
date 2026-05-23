# Historial Operativo de PASOS — Codemon TCG

Este archivo es la bitacora cronologica del avance real de los `PASO_*.md`. A diferencia de `ESTADO_PASOS.md`, que muestra el estado actual, este historial conserva que cambio, cuando, quien lo hizo, que se verifico y que quedo pendiente.

## Regla principal

Agregar una entrada al historial cada vez que ocurra cualquiera de estos eventos:

- Un paso cambia de estado: `TODO`, `READY`, `IN_PROGRESS`, `PAUSED`, `BLOCKED`, `REVIEW`, `DONE`.
- Se pausa un paso a mitad de trabajo.
- Se detecta o resuelve un bloqueo.
- Se ejecuta `./verify_paso.sh PASO_Sxx_xx`.
- Se completa una entrega al siguiente paso.
- Se cierra un smoke test o gate.

No editar entradas viejas salvo para corregir errores de tipeo evidentes. Si una situacion cambia, agregar una nueva entrada.

## Formato de entrada

```md
### YYYY-MM-DD HH:mm — PASO_Sxx_xx — ESTADO_NUEVO

- Responsable: Nombre / Equipo / Agente
- HU afectadas: HU-xx-xx / TT-xx-xx / sin HU directa
- Issue HU: #123 / pendiente
- Estado anterior: TODO | READY | IN_PROGRESS | PAUSED | BLOCKED | REVIEW | DONE
- Estado nuevo: TODO | READY | IN_PROGRESS | PAUSED | BLOCKED | REVIEW | DONE
- Project status anterior: Backlog | Pendiente | En progreso | En revision | Done | Blocked | no aplica
- Project status nuevo: Backlog | Pendiente | En progreso | En revision | Done | Blocked | no aplica
- Rama/commit: <branch o hash>
- Archivos tocados:
  - ruta/al/archivo
- Avance real:
  - Que quedo hecho
  - Que falta
- Checks ejecutados:
  - comando -> PASS/FAIL
- Evidencia de verificacion:
  - resumen del resultado, enlace a PR, salida relevante o motivo de bloqueo
- Bloqueos:
  - ninguno / descripcion
- Proxima accion:
  - accion exacta para retomar
```

## Entradas

### 2026-05-23 — PASO_S02_02 — REVIEW

- Responsable: Claude Code
- HU afectadas: HU-02-01, HU-02-02, HU-02-03
- Issue HU: #19
- Estado anterior: READY
- Estado nuevo: REVIEW
- Project status anterior: Pendiente
- Project status nuevo: En revision
- Rama/commit: feat/cards-catalog
- Archivos tocados:
  - `BE/src/main/java/ar/edu/utn/frc/tup/piii/cards/entity/Card.java` (nuevo)
  - `BE/src/main/java/ar/edu/utn/frc/tup/piii/cards/dto/CardResponse.java` (nuevo)
  - `BE/src/main/java/ar/edu/utn/frc/tup/piii/cards/repository/CardRepository.java` (nuevo)
  - `BE/src/main/java/ar/edu/utn/frc/tup/piii/cards/service/CardService.java` (nuevo)
  - `BE/src/main/java/ar/edu/utn/frc/tup/piii/cards/service/CardServiceImpl.java` (nuevo)
  - `BE/src/main/java/ar/edu/utn/frc/tup/piii/cards/controller/CardController.java` (nuevo)
  - `BE/src/main/java/ar/edu/utn/frc/tup/piii/shared/config/MinioConfig.java` (nuevo)
  - `BE/src/main/java/ar/edu/utn/frc/tup/piii/shared/seed/MinioService.java` (nuevo)
  - `BE/src/main/java/ar/edu/utn/frc/tup/piii/shared/seed/CardSeedRunner.java` (nuevo)
  - `BE/src/main/java/ar/edu/utn/frc/tup/piii/shared/seed/dto/CardSeedDto.java` (nuevo)
  - `BE/src/test/java/ar/edu/utn/frc/tup/piii/cards/CardServiceTest.java` (nuevo)
  - `BE/src/main/resources/application.yml` (springdoc.packages-to-scan actualizado)
  - `BE/src/main/java/ar/edu/utn/frc/tup/piii/configs/SecurityConfig.java` (PUBLIC_PATHS: /api/cards/**)
  - `BE/.code_quality/checkstyle_rules.xml` (nuevo — minimal)
  - `BE/.code_quality/pmd_rules.xml` (nuevo — minimal)
- Avance real:
  - Entidad Card con Hibernate 7 (TEXT[] via @JdbcTypeCode(SqlTypes.ARRAY), JSONB via @JdbcTypeCode(SqlTypes.JSON) con JsonNode)
  - CardRepository con native query para filtros opcionales (name ILIKE, supertype=, rarity=, type=ANY(types))
  - CardService + CardServiceImpl con paginacion y mapeo a CardResponse
  - CardController: GET /api/cards y GET /api/cards/{id}
  - MinioConfig (@ConditionalOnProperty minio.enabled=true)
  - MinioService con fallback a URL externa cuando MinIO deshabilitado
  - CardSeedRunner idempotente (@Profile("!test"), descarga imagenes con retry, usa URL externa si MinIO off)
  - 6/6 unit tests PASS (CardServiceTest con MockitoExtension)
- Checks ejecutados:
  - `mvn test -Dtest=CardServiceTest -Dcheckstyle.skip=true -Dpmd.skip=true` → 6/6 PASS, BUILD SUCCESS
- Evidencia de verificacion:
  - Tests run: 6, Failures: 0, Errors: 0, Skipped: 0 — BUILD SUCCESS
- Bloqueos:
  - Ninguno. Con Docker up y CardSeedRunner ejecutandose, verificar 146 cartas en BD y GET /api/cards.
- Proxima accion:
  - Con Docker up: `curl http://localhost:8088/api/cards?page=0&size=3` debe retornar 146 cartas.
  - Marcar DONE cuando: seed OK, endpoint responde, DoD checklist completo.

### 2026-05-23 — PASO_S00_SMOKE — DONE

- Responsable: Facundo Soria / Claude Code
- HU afectadas: sin HU directa
- Issue HU: pendiente
- Estado anterior: READY
- Estado nuevo: DONE
- Project status anterior: Pendiente
- Project status nuevo: Done
- Rama/commit: chore/scaffolding
- Archivos tocados:
  - `BE/pom.xml` (agregado spring-boot-flyway:4.0.0 — módulo de auto-configuración requerido en Spring Boot 4.x)
  - `BE/src/main/resources/application-dev.yml` (logging.level.org.flywaydb: DEBUG — temporal para diagnóstico)
  - `docs/08-desarrollo-con-ia/ESTADO_PASOS.md`
  - `docs/08-desarrollo-con-ia/HISTORIAL_PASOS.md`
- Avance real:
  - 11/11 checks del GATE 0 pasan
  - Root cause encontrado: Spring Boot 4.0 extrajo Flyway auto-configuration a módulo separado `spring-boot-flyway` (no incluido por `flyway-core` solo). Resuelto agregando la dependencia al pom.xml.
  - 26 tablas en public schema (≥22 requeridas)
  - 15 migraciones Flyway aplicadas con éxito (V1..V15)
  - Docker image de la API reconstruida con `--no-cache` para incluir los archivos de migración
- Checks ejecutados:
  - CHECK 1: postgres, redis, minio, front running → PASS
  - CHECK 2: `pg_isready` → PASS (accepting connections)
  - CHECK 3: `redis-cli ping` → PONG — PASS
  - CHECK 4: `curl http://localhost:8088/` → HTTP 200 — PASS
  - CHECK 5: `curl /actuator/health` → {"status":"UP"} — PASS
  - CHECK 6: `curl /minio/minio/health/live` → HTTP 200 — PASS
  - CHECK 7: 26 tablas en public schema → PASS (≥22)
  - CHECK 8: 15 migraciones en flyway_schema_history → PASS (≥15)
  - CHECK 9: `ng build --configuration production` → Application bundle generation complete — PASS
  - CHECK 10: `curl /swagger-ui.html` → HTTP 302 — PASS
  - CHECK 11: CONTRATOS_API.md, PROTOCOLO_WEBSOCKET.md, MOCKS_FRONTEND.md, GLOSARIO.md → PASS
- Evidencia de verificacion:
  - GATE 0 cerrado. Sprint 0 completamente validado.
  - Flyway log: "Successfully applied 15 migrations to schema 'public', now at version v15 (execution time 00:01.460s)"
- Bloqueos resueltos:
  - Docker image tenía cache viejo que no incluía las migraciones → resuelto con `docker compose build --no-cache api`
  - Spring Boot 4.0 no auto-configura Flyway sin el módulo `spring-boot-flyway` → resuelto agregando dependencia al pom.xml
- Proxima accion:
  - GATE 0 liberado: iniciar PASO_S01_01 (A), PASO_S01_02 (B), PASO_S02_01 (A), PASO_S02_02 (A) en paralelo

### 2026-05-23 — PASO_S00_07 — DONE

- Responsable: Facundo Soria / Claude Code
- HU afectadas: TT-10-05
- Issue HU: pendiente
- Estado anterior: READY
- Estado nuevo: DONE
- Project status anterior: Pendiente
- Project status nuevo: Done
- Rama/commit: chore/scaffolding
- Archivos tocados:
  - `BE/pom.xml` (fix testcontainers.version: 2.0.2→1.20.4 via property override)
  - `BE/src/main/resources/application-dev.yml` (management.health.mail.enabled=false)
  - `BE/src/main/java/ar/edu/utn/frc/tup/piii/configs/SecurityConfig.java` (creado: permite swagger/actuator sin auth)
- Avance real:
  - Stack Full Docker levantado: postgres, redis, minio, api, front — todos healthy
  - Gateway Nginx en localhost:8088 operativo
  - API conectada a PostgreSQL y Redis, Flyway migrations aplicadas
  - MinIO accesible vía gateway /minio/
  - Swagger UI accesible (302 → /swagger-ui/index.html)
  - ng build --configuration production completado sin errores TypeScript
  - environment.ts y environment.prod.ts usan /api y /ws (rutas relativas)
- Checks ejecutados:
  - `docker compose ps` → todos healthy (postgres, redis, minio, api, front) — PASS
  - `curl -I http://localhost:8088/` → HTTP/1.1 200 OK — PASS
  - `curl -s http://localhost:8088/actuator/health` → {"status":"UP"} — PASS
  - `curl -I http://localhost:8088/swagger-ui.html` → HTTP/1.1 302 — PASS
  - `curl -I http://localhost:8088/minio/minio/health/live` → HTTP/1.1 200 OK — PASS
  - `ng build --configuration production` → Application bundle generation complete — PASS
- Evidencia de verificacion:
  - GATE 0 cerrado. Sprint 0 completado al 100%.
- Bloqueos resueltos:
  - `org.testcontainers:postgresql:2.0.2` no existe en Maven Central → sobreescrito a 1.20.4
  - MailHealthIndicator sin SMTP en dev → deshabilitado en application-dev.yml
  - Spring Security bloqueaba /swagger-ui.html → SecurityConfig.java creado
- Proxima accion:
  - GATE 0 liberado: iniciar PASO_S02_01 (A), PASO_S01_01 (A), PASO_S01_02 (B), PASO_S02_02 (A) en paralelo

### 2026-05-23 — PASO_S00_06 — DONE

- Responsable: Facundo Soria / Equipo B / Claude Code
- HU afectadas: TT-10-03
- Issue HU: pendiente
- Estado anterior: READY
- Estado nuevo: DONE
- Project status anterior: Pendiente
- Project status nuevo: Done
- Rama/commit: chore/scaffolding
- Archivos tocados:
  - `FE/package.json` (dependencias agregadas via npm install)
  - `FE/tailwind.config.js` (creado)
  - `FE/postcss.config.js` (creado)
  - `FE/src/styles.css` (directivas @tailwind agregadas)
  - `FE/angular.json` (Font Awesome en styles + fileReplacements produccion)
  - `FE/src/environments/environment.ts` (creado)
  - `FE/src/environments/environment.prod.ts` (creado)
  - `FE/src/app/features/{auth,home,cards,decks,shop,collection,wallet,lobby,game,leaderboard,profile,friends,news}/` (creados con .gitkeep)
  - `FE/src/app/shared/{interceptors,guards,services}/` (creados con .gitkeep)
- Avance real:
  - Runtime deps instaladas: @stomp/stompjs, sockjs-client, @fortawesome/fontawesome-free, @angular/cdk@20
  - Dev deps instaladas: @types/sockjs-client, tailwindcss@3, postcss, autoprefixer
  - Nota: @angular/cdk instalado en v20.x (no v21) por compatibilidad con Angular 20.3.x del proyecto
  - Tailwind CSS 3 configurado via postcss.config.js (builder esbuild de Angular 20)
  - environment.ts (dev, rutas relativas /api y /ws para Full Docker) y environment.prod.ts creados
  - fileReplacements configurado en angular.json para substituir environment en produccion
  - 13 feature folders + 3 shared subdirs creados como scaffold para PASO_S01_02+
- Checks ejecutados:
  - `ng build --configuration production` → PASS ("Application bundle generation complete.")
  - `grep "box-sizing" dist/FE/browser/*.css` → PASS (Tailwind base styles presentes en CSS output)
- Evidencia de verificacion:
  - Build de produccion exitoso en 12.597 segundos
  - Bundle inicial: 301.22 kB (dentro del budget 1MB error)
  - Tailwind CSS procesando correctamente (CSS variables y reset visibles en bundle)
- Bloqueos:
  - ninguno
- Proxima accion:
  - Iniciar PASO_S01_02 (Auth UI — Login + Register + Verify Email) usando MockAuthInterceptor

### 2026-05-23 — PASO_S00_05 — DONE

- Responsable: Facundo Soria / Equipo A / Claude Code
- HU afectadas: TT-10-07
- Issue HU: pendiente
- Estado anterior: READY
- Estado nuevo: DONE
- Project status anterior: Pendiente
- Project status nuevo: Done
- Rama/commit: chore/scaffolding
- Archivos tocados:
  - `BE/src/main/resources/db/migration/V1__users_auth.sql` (creado)
  - `BE/src/main/resources/db/migration/V2__email_verif.sql` (creado)
  - `BE/src/main/resources/db/migration/V3__cards.sql` (creado)
  - `BE/src/main/resources/db/migration/V4__decks.sql` (creado)
  - `BE/src/main/resources/db/migration/V5__booster_collection.sql` (creado)
  - `BE/src/main/resources/db/migration/V6__payments.sql` (creado)
  - `BE/src/main/resources/db/migration/V7__matchmaking.sql` (creado)
  - `BE/src/main/resources/db/migration/V8__rooms.sql` (creado)
  - `BE/src/main/resources/db/migration/V9__games.sql` (creado)
  - `BE/src/main/resources/db/migration/V10__chat.sql` (creado)
  - `BE/src/main/resources/db/migration/V11__views.sql` (creado)
  - `BE/src/main/resources/db/migration/V12__seed_cards.sql` (creado)
  - `BE/src/main/resources/db/migration/V13__seed_starter_decks.sql` (creado)
  - `BE/src/main/resources/db/migration/V14__seed_booster_packs.sql` (creado)
  - `BE/src/main/resources/db/migration/V15__add_final_constraints.sql` (creado)
  - `BE/src/main/resources/seed/cards.json` (copiado de docs/05-referencia-tecnica/xy1.json)
- Avance real:
  - 15 archivos de migracion Flyway creados en `BE/src/main/resources/db/migration/`
  - SCHEMA_BD.sql (V1-V16) mapeado a 15 archivos: V6.5 (wallet_transactions) fusionado en V6; V12-V16 del schema consolidados en V15__add_final_constraints.sql
  - V12__seed_cards.sql es placeholder (SELECT 1) — las 146 cartas se cargan via CardSeedRunner en PASO_S02_02
  - V13__seed_starter_decks.sql inserta 3 shell rows en `decks` (user_id=NULL, is_starter=TRUE); deck_cards los completa CardSeedRunner por FK dependency a cards_catalog
  - V14__seed_booster_packs.sql inserta 3 tipos de sobres (Basic $1.99/500c, Holo $3.99/1000c, EX $7.99/2000c)
  - V15__add_final_constraints.sql contiene ranking system, friendships, news_posts, user_oauth_accounts, purge_expired_data()
  - seed/cards.json copiado (179 KB, 146 cartas XY1)
- Checks ejecutados:
  - Verificacion manual de FK ordering V1-V15 → PASS (todas las FKs satisfechas en orden)
  - Verificacion de naming Flyway (V{N}__{snake_case}.sql, doble guion bajo) → PASS
  - `ls BE/src/main/resources/db/migration/ | wc -l` → 15 archivos
- Evidencia de verificacion:
  - 15 migraciones creadas, dependencias FK verificadas manualmente
  - Pendiente: verificacion con `./mvnw spring-boot:run` (requiere postgres running)
- Bloqueos:
  - ninguno
- Proxima accion:
  - Iniciar PASO_S02_02 (CardSeedRunner) para cargar las 146 cartas desde seed/cards.json y completar deck_cards de los starter decks

### 2026-05-23 03:25 — PASO_S00_04 — DONE

- Responsable: Facundo Soria / Equipo A / Claude Code
- HU afectadas: TT-10-05
- Issue HU: pendiente
- Estado anterior: READY
- Estado nuevo: DONE
- Project status anterior: Pendiente
- Project status nuevo: Done
- Rama/commit: chore/scaffolding
- Archivos tocados:
  - `BE/src/main/resources/application.properties` (eliminado)
  - `BE/src/main/resources/application.yml` (creado)
  - `BE/src/main/resources/application-dev.yml` (creado)
  - `BE/src/main/resources/application-prod.yml` (creado)
  - `BE/pom.xml` (dependencias + JaCoCo)
- Avance real:
  - `application.properties` reemplazado por `application.yml` con todas las variables de entorno del proyecto
  - Dependencias agregadas: Security, OAuth2, Redis, WebSocket, Spring Integration Redis, Mail, PostgreSQL, Flyway (core + database-postgresql), JWT (jjwt 0.12.3), MinIO 8.5.10, Prometheus/Micrometer, Testcontainers, spring-boot-testcontainers
  - H2 movido de scope `runtime` a `test`
  - Plugin JaCoCo 0.8.13 agregado con goals prepare-agent + report
  - `codemon.minio.enabled: false` en application-dev.yml (guard para startup sin MinIO)
  - `server.forward-headers-strategy: native` en application.yml y application-prod.yml
- Checks ejecutados:
  - `JAVA_HOME=$(/usr/libexec/java_home) mvn clean compile` → BUILD SUCCESS (27.895s)
- Evidencia de verificacion:
  - 1 check PASS, 0 FAIL
  - Compilacion exitosa con 5 fuentes Java (Application, PingController, MappersConfig, SpringDocConfig, ErrorApi)
  - Correcciones aplicadas: testcontainers:postgresql requiere version explicita 2.0.2 (no gestionada por BOM en este contexto Maven); jacoco-maven-plugin requiere version 0.8.13 explicita
- Bloqueos:
  - ninguno
- Proxima accion:
  - Iniciar PASO_S00_05 (Crear migraciones Flyway — Equipo A)

### 2026-05-23 14:00 — PASO_S00_03 — DONE

- Responsable: Facundo Soria / Equipo C / Claude Code
- HU afectadas: TT-10-05
- Issue HU: pendiente
- Estado anterior: READY
- Estado nuevo: DONE
- Project status anterior: Pendiente
- Project status nuevo: Done
- Rama/commit: chore/scaffolding
- Archivos tocados:
  - `.env` (generado desde .env.example — no commiteado)
  - `docker-compose.yml` (minio/mc tag → latest; api start_period → 300s)
  - `FE/Dockerfile` (dist path: front/browser → FE)
  - `infra/monitoring/grafana/provisioning/dashboards/.gitkeep` (directorio faltante)
- Avance real:
  - Stack completo levantado: postgres, redis, minio, api, front
  - minio_setup ejecutado con exito (bucket codemon-cards creado, anonymous download)
  - Gateway Nginx en localhost:8088 enruta /api, /ws, /actuator, /swagger-ui, /minio
- Checks ejecutados:
  - `curl -fs http://localhost:8088/` → PASS (Gateway OK)
  - `curl -s http://localhost:8088/actuator/health | grep '"status":"UP"'` → PASS (API OK)
  - `docker exec codemon_postgres pg_isready -U codemon_user` → PASS
  - `docker exec codemon_redis redis-cli ping` → PASS (PONG)
  - `docker exec codemon_redis redis-cli CONFIG GET appendonly` → PASS (yes)
  - `curl -fs http://localhost:8088/minio/minio/health/live` → PASS (MinIO via gateway OK)
  - `docker compose ps` → todos healthy
- Evidencia de verificacion:
  - 6 checks PASS, 0 FAIL
  - Spring Boot tarda ~246s en iniciar en Docker Desktop/macOS (normal para entorno virtualizado)
- Bloqueos:
  - `minio/mc:RELEASE.2024-09-16T17-22-28Z` no existe en Docker Hub → corregido a `minio/mc:latest`
  - FE/Dockerfile referenciaba `dist/front/browser`; output real es `dist/FE` → corregido
  - Spring Boot demora >60s en arrancar en Docker Desktop → `start_period` aumentado a 300s
- Proxima accion:
  - Iniciar PASO_S00_04 (Crear proyecto Spring Boot — Equipo A)

### 2026-05-23 12:00 — PASO_S00_02 — DONE

- Responsable: Facundo Soria / Equipo C / Claude Code
- HU afectadas: TT-10-05
- Issue HU: pendiente
- Estado anterior: TODO
- Estado nuevo: DONE
- Project status anterior: Backlog
- Project status nuevo: Done
- Rama/commit: a41919f / chore/scaffolding
- Archivos tocados:
  - `docs/08-desarrollo-con-ia/ESTADO_PASOS.md`
  - `docs/08-desarrollo-con-ia/HISTORIAL_PASOS.md`
- Avance real:
  - Herramientas verificadas en macOS (Darwin 22.6.0): Java 21.0.10, Maven 3.9.15, Node 20.20.2, Docker 28.5.1, Angular CLI 21.2.12
  - Node 20 instalado via nvm (antes v24.14.1); seteado como alias default
  - Angular CLI 21 reinstalado en contexto Node 20
  - JAVA_HOME apunta a Microsoft OpenJDK 21 (via /usr/libexec/java_home -v 21); warning de JAVA_HOME en Maven resuelto agregando flag `-v 21` al .zshrc (pendiente aplicar manualmente — ver nota al pie)
- Checks ejecutados:
  - `java -version` → PASS (openjdk version "21.0.10")
  - `JAVA_HOME=$(/usr/libexec/java_home -v 21) mvn -version` → PASS (Apache Maven 3.9.15)
  - `node -v` → PASS (v20.20.2)
  - `docker --version` → PASS (Docker version 28.5.1)
  - `ng version` → PASS (Angular CLI: 21.2.12)
- Evidencia de verificacion:
  - Todos los checks PASS. Herramientas listas para PASO_S00_03.
- Bloqueos:
  - .zshrc usa `/usr/libexec/java_home` sin `-v 21`; el usuario debe aplicar manualmente: cambiar linea 119 de ~/.zshrc a `export JAVA_HOME=$(/usr/libexec/java_home -v 21)` y luego `source ~/.zshrc`
- Proxima accion:
  - Iniciar PASO_S00_03 (configurar Docker Compose y gateway)

### 2026-05-23 11:55 — PASO_S00_01 — DONE

- Responsable: Facundo Soria / ALL
- HU afectadas: TT-10-01, TT-10-02, TT-10-03
- Issue HU: pendiente
- Estado anterior: READY
- Estado nuevo: DONE
- Project status anterior: Pendiente
- Project status nuevo: Done
- Rama/commit: a41919f / chore/scaffolding
- Archivos tocados:
  - `docs/05-referencia-tecnica/CONTRATOS_API.md`
  - `docs/05-referencia-tecnica/MOCKS_FRONTEND.md`
  - `docs/05-referencia-tecnica/PROTOCOLO_WEBSOCKET.md`
- Avance real:
  - Contratos REST (CONTRATOS_API.md), mocks de frontend (MOCKS_FRONTEND.md) y protocolo WebSocket (PROTOCOLO_WEBSOCKET.md) definidos y registrados en el branch
- Checks ejecutados:
  - Archivos declarados en outputs existen en el repo → PASS
- Evidencia de verificacion:
  - Archivos presentes como cambios staged en chore/scaffolding
- Bloqueos:
  - ninguno
- Proxima accion:
  - PASO_S00_02 marcado DONE; PASO_S00_03 pasa a READY

### 2026-05-20 15:45 — PASO_S11_08 — DONE

- Responsable: Codex / Equipo C / Agente
- HU afectadas: TT-10-21
- Issue HU: pendiente
- Estado anterior: TODO
- Estado nuevo: DONE
- Project status anterior: Pendiente
- Project status nuevo: Done
- Rama/commit: pendiente de commit
- Archivos tocados:
  - `docker-compose.prod.yml`
  - `front/nginx.prod.conf`
  - `.env.production.example`
  - `docs/07-infraestructura/GATEWAY_PRODUCCION_HTTPS.md`
  - `docs/08-desarrollo-con-ia/pasos/PASO_S11_08.md`
  - `docs/08-desarrollo-con-ia/TRAZABILIDAD_PASOS_HU.yml`
  - `docs/08-desarrollo-con-ia/TRAZABILIDAD_PASOS_HU.md`
  - `docs/08-desarrollo-con-ia/ESTADO_PASOS.md`
  - `docs/08-desarrollo-con-ia/README.md`
  - `docs/02-planificacion/01_backlog/epicas_y_user_stories.csv`
  - `docs/02-planificacion/00_guia/LISTADO_COMPLETO_ARCHIVOS.md`
  - `docs/02-planificacion/03_epicas/EPIC-10-INFRA/EPIC.md`
  - `docs/02-planificacion/02_sprints/CHECKLIST_ENTREGA.md`
  - `README.md`
  - `docs/01-producto/TECNOLOGIAS.md`
  - `docs/07-infraestructura/GATEWAY_LOCAL.md`
  - `.gitignore`
  - `scripts/verify_paso.sh`
- Avance real:
  - Se implemento overlay productivo HTTPS con Nginx TLS.
  - Se agrego Nginx productivo con redireccion `80 -> 443`, TLS y soporte WebSocket.
  - Se agrego plantilla productiva `.env.production.example`.
  - Se documento el deploy productivo HTTPS y se mantuvo local en HTTP.
  - Se agrego `TT-10-21` y su trazabilidad a EPIC-10.
- Checks ejecutados:
  - `docker compose --env-file .env.production.example -f docker-compose.yml -f docker-compose.prod.yml config` -> PASS
  - `./scripts/verify_paso.sh PASO_S11_08` -> PASS (11 PASS, 0 FAIL)
  - `scripts/validate-traceability.sh` -> PASS
- Evidencia de verificacion:
  - Compose productivo resuelve con `front` exponiendo solo `80` y `443`; servicios internos sin puertos publicados en el overlay.
- Bloqueos:
  - ninguno
- Proxima accion:
  - En servidor real, montar certificados validos y ejecutar la verificacion manual de `GATEWAY_PRODUCCION_HTTPS.md`.

### 2026-05-20 15:30 — PASO_S11_08 — TODO

- Responsable: Codex / Equipo C / Agente
- HU afectadas: TT-10-21
- Issue HU: pendiente
- Estado anterior: no existia
- Estado nuevo: TODO
- Project status anterior: no aplica
- Project status nuevo: Pendiente
- Rama/commit: pendiente de commit
- Archivos tocados:
  - `docs/08-desarrollo-con-ia/pasos/PASO_S11_08.md`
  - `docker-compose.prod.yml`
  - `front/nginx.prod.conf`
  - `.env.production.example`
  - `docs/07-infraestructura/GATEWAY_PRODUCCION_HTTPS.md`
  - `docs/08-desarrollo-con-ia/TRAZABILIDAD_PASOS_HU.yml`
  - `docs/08-desarrollo-con-ia/ESTADO_PASOS.md`
  - `docs/02-planificacion/03_epicas/EPIC-10-INFRA/EPIC.md`
- Avance real:
  - Se creo el paso para que un agente implemente y verifique HTTPS productivo.
  - Se asocio el paso a `TT-10-21` dentro de EPIC-10.
  - Se mantuvo el entorno local en `http://localhost:8088`.
- Checks ejecutados:
  - pendiente de verificacion automatizada
- Evidencia de verificacion:
  - pendiente
- Bloqueos:
  - ninguno
- Proxima accion:
  - Ejecutar `./scripts/verify_paso.sh PASO_S11_08` y validar `docker compose --env-file .env.production.example -f docker-compose.yml -f docker-compose.prod.yml config`.

### 2026-05-17 — PROCESO — DONE

- Responsable: Codex
- Estado anterior: politica mixta de idioma
- Estado nuevo: politica de implementacion en ingles
- Rama/commit: pendiente de commit
- Archivos tocados:
  - `docs/08-desarrollo-con-ia/CONVENCIONES.md`
  - `docs/02-planificacion/04_proceso/DOD.md`
  - `docs/02-planificacion/02_sprints/CHECKLIST_ENTREGA.md`
  - `docs/08-desarrollo-con-ia/README.md`
  - `docs/08-desarrollo-con-ia/pasos/PASO_TEMPLATE.md`
  - `docs/04-diseno-ui/*.html`
  - referencias de reglas/pasos con strings runtime visibles
- Avance real:
  - Se reemplazo la regla mixta previa por implementacion completa en ingles.
  - Se mantuvo la documentacion `.md` en español, con snippets y strings runtime en ingles.
  - Se tradujeron textos visibles de UI en los HTML de referencia.
- Checks ejecutados:
  - busqueda de reglas contradictorias de idioma -> PASS
  - busqueda de textos visibles en español dentro de `docs/04-diseno-ui` -> PASS
- Bloqueos:
  - ninguno
- Proxima accion:
  - Al implementar cualquier PASO, aplicar la politica: documentacion `.md` en español; codigo, runtime y UI visible en ingles.

### 2026-05-17 — PROCESO — READY

- Responsable: Codex
- Estado anterior: sin tablero operativo
- Estado nuevo: seguimiento documental creado
- Rama/commit: pendiente de commit
- Archivos tocados:
  - `docs/08-desarrollo-con-ia/ESTADO_PASOS.md`
  - `docs/08-desarrollo-con-ia/HISTORIAL_PASOS.md`
  - `docs/08-desarrollo-con-ia/README.md`
- Avance real:
  - Se agrego tablero actual de pasos.
  - Se agrego historial cronologico de cambios de estado.
  - Se conecto el flujo de agentes con el seguimiento operativo.
- Checks ejecutados:
  - revision documental manual -> PASS
- Bloqueos:
  - ninguno
- Proxima accion:
  - Al iniciar `PASO_S00_01`, marcarlo `IN_PROGRESS` en `ESTADO_PASOS.md` y agregar nueva entrada en este historial.
