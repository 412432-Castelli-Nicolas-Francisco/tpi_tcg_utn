# Manual de Despliegue — Codemon TCG

Este documento describe el **despliegue real en producción** del proyecto, tal
como está corriendo en el servidor `capa8.servidin.net.ar`.

> **Estado actual:** el despliegue productivo sirve la aplicación por **HTTP en el
> puerto 80** (sin TLS). La configuración HTTPS con dominio y certificados queda
> documentada como mejora futura en
> [GATEWAY_PRODUCCION_HTTPS.md](GATEWAY_PRODUCCION_HTTPS.md) — **no** es el estado
> desplegado hoy.

---

## 1. Resumen del entorno

| Aspecto | Valor real en producción |
|---|---|
| Host | `capa8.servidin.net.ar` |
| Acceso público | `http://capa8.servidin.net.ar` (puerto **80**) |
| WebSocket | `ws://capa8.servidin.net.ar/ws` |
| TLS / HTTPS | No (pendiente — ver doc HTTPS) |
| Gateway | Nginx (`FE/nginx.server.conf`) — único punto de entrada |
| Orquestación | Docker Compose (base + overlay de servidor) |
| Infra de datos | PostgreSQL 16, Redis 7, MinIO — **contenedores propios**, aislados del stack de test |

El stack productivo es **autocontenido**: levanta su propia base de datos, Redis y
MinIO dentro de la red Docker del proyecto, sin depender de infraestructura externa.

---

## 2. Archivos involucrados

| Archivo | Función |
|---|---|
| `docker-compose.yml` | Stack base (api, front, monitoreo). |
| `docker-compose.server.yml` | **Overlay de producción**: agrega postgres/redis/minio propios, expone el front en el puerto 80 y conecta la API a esos servicios por nombre de red. |
| `FE/nginx.server.conf` | Configuración Nginx del gateway de producción (proxy a `api:8080`, `/ws`, y `/minio/*` al contenedor MinIO). |
| `.env.server` | Variables de entorno de producción (no versionado). Ver `.env.example` para las claves. |

---

## 3. Requisitos previos

- Acceso SSH al servidor (`capa8.servidin.net.ar`).
- Docker y Docker Compose v2 instalados en el host.
- El puerto **80** del host disponible (el NAT/reenvío del servidor expone ese puerto públicamente).
- Archivo `.env.server` con los valores de producción (DB, MinIO, JWT, email, etc.).

---

## 4. Despliegue paso a paso

```bash
# 1. Clonar / actualizar el repo en el servidor
git clone <repo-url> codemon && cd codemon
# (o git pull en un checkout existente)

# 2. Crear el archivo de entorno de producción a partir de la plantilla
cp .env.example .env.server
# Editar .env.server: completar JWT_SECRET (>=32 chars), credenciales de DB,
# MinIO, EMAIL_* y MP_ACCESS_TOKEN con los valores reales de producción.

# 3. Levantar el stack productivo (base + overlay de servidor)
docker compose \
  -f docker-compose.yml \
  -f docker-compose.server.yml \
  --env-file .env.server \
  up -d --build

# 4. Verificar el estado de los contenedores
docker compose -f docker-compose.yml -f docker-compose.server.yml ps
```

El overlay levanta, además de `api` y `front`:

- `codemon_prod_postgres` (PostgreSQL 16, volumen `postgres_prod_data`)
- `codemon_prod_redis` (Redis 7, `appendonly`, maxmemory 256mb / `volatile-lru`)
- `codemon_prod_minio` + `codemon_prod_minio_setup` (crea el bucket `codemon-cards` con acceso de descarga anónima)

Las migraciones de base de datos (Flyway, 58 migraciones) y el seed de cartas se
aplican automáticamente al arrancar la API.

---

## 5. Verificación post-despliegue

```bash
# Salud de la API a través del gateway
curl -I http://capa8.servidin.net.ar

# Endpoint de health
curl http://capa8.servidin.net.ar/actuator/health

# Catálogo de cartas (debe devolver datos)
curl "http://capa8.servidin.net.ar/api/cards?size=3"
```

Healthchecks integrados: postgres (`pg_isready`), redis (`redis-cli ping`), minio
(`/minio/health/live`) y api (`/actuator/health`). Si la API queda `unhealthy`,
revisar que postgres y redis estén `healthy` primero (la API espera por ellos vía
`depends_on`).

---

## 6. Operación

```bash
# Ver logs de la API
docker logs codemon_api -f

# Reiniciar solo la API tras un cambio de imagen
docker compose -f docker-compose.yml -f docker-compose.server.yml \
  --env-file .env.server up -d --build api

# Detener el stack (conserva volúmenes de datos)
docker compose -f docker-compose.yml -f docker-compose.server.yml down
```

Los datos persisten en los volúmenes `postgres_prod_data`, `redis_prod_data` y
`minio_prod_data`. **No** usar `down -v` en producción salvo que se quiera borrar
todos los datos.

---

## 7. Aislamiento del entorno de test

El overlay de servidor crea contenedores con nombres `codemon_prod_*` y sus propios
volúmenes, de modo que el stack productivo **no toca** el postgres/redis/minio del
entorno de test que comparten los compañeros. Ambos stacks pueden coexistir en el
mismo host.

---

## 8. Mejora futura: HTTPS

El paso a HTTPS (dominio + Let's Encrypt/Certbot, redirección 80→443, `wss://`)
está especificado en [GATEWAY_PRODUCCION_HTTPS.md](GATEWAY_PRODUCCION_HTTPS.md).
Requiere agregar un overlay con los puertos 443 y los certificados montados, y
ajustar `MINIO_PUBLIC_URL` / `CORS_ALLOWED_ORIGINS` al dominio con `https://`.
