# Monitoring — Codemon

Stack: **Prometheus** (scrape) + **Grafana** (dashboards) + exporters
(cAdvisor, postgres_exporter, redis_exporter) y las métricas de la API vía
Micrometer en `/actuator/prometheus`.

## Dashboards

| Dashboard | Qué muestra | Fuente |
|-----------|-------------|--------|
| Codemon - Negocio | usuarios, partidas, sobres, ingresos | métricas custom `codemon_*` de la API |
| Codemon - Sistema | JVM, requests, status HTTP, Hikari, cache | Micrometer (`http_server_requests_*`, `jvm_*`, `hikaricp_*`) |
| Codemon - Contenedores | RAM/CPU/red por contenedor y totales | cAdvisor (`container_*`, `machine_*`) |
| Codemon - PostgreSQL | conexiones, TPS, cache hit | postgres_exporter |
| Codemon - Redis | memoria, keys, hit ratio, ops/s | redis_exporter |

## Códigos de estado HTTP (panel "Requests por código HTTP")

El panel agrupa los requests de la API por clase de estado:

- **2xx OK** — `status=~"2.."`
- **3xx Redirect** — `status=~"3.."`
- **4xx Cliente** — `status=~"4.."` (validación, auth, no encontrado…)
- **5xx Servidor** — `status=~"5.."` (errores no controlados)

> **Sobre "por lugar" (front vs api):** hoy la **única fuente** de status HTTP es
> la **API** (Spring Boot, label `service="api"`). El **front** es Angular estático
> servido por **Nginx**, y Nginx **no está exportando métricas**, así que no hay
> status codes "del front" en Prometheus.
>
> Si quisieras separar front vs api de verdad, hay que agregar un exporter de Nginx
> al `prometheus.yml`. Opciones:
> - `nginx-prometheus-exporter` + `stub_status` → da conteos agregados, **no** por status.
> - exporter basado en logs (p. ej. `nginx-log-exporter` o `mtail` sobre el access log)
>   → sí da el desglose por código, pero requiere parsear los logs de Nginx.
>
> Para el alcance del TPI alcanza con el desglose de la API (un solo `service`).

## Latencia (dashboard "Codemon - Sistema")

Los paneles de latencia usan `http_server_requests_seconds`:

- **Latencia HTTP — total**: promedio (`rate(sum)/rate(count)`, siempre disponible)
  + `p50/p95/p99` vía `histogram_quantile`.
- **Latencia HTTP — por endpoint (p95)**: p95 por `uri`, para ver qué ruta es la lenta.
- **Heatmap** de distribución de latencias.

> Los percentiles y el heatmap necesitan los **buckets** del histograma. Se habilitan
> en `BE/src/main/resources/application.yml` con
> `management.metrics.distribution.percentiles-histogram.http.server.requests: true`.
> Sin eso solo funciona el promedio. **Requiere rebuild + redeploy de la API.**

## Redis "sin datos"

Si el panel **"Memoria Redis (%)"** aparece vacío: Redis necesita `maxmemory`
configurado, si no `redis_memory_max_bytes = 0` y el cálculo `used / max` divide
por cero. Ya está seteado en `docker-compose.server.yml`
(`--maxmemory 256mb --maxmemory-policy volatile-lru`).

Si **todos** los paneles de Redis están vacíos, el problema es el exporter: en local
el `redis_exporter` apunta a `host.docker.internal:6379` (Redis del host), y en el
server a `redis:6379` (contenedor de la red). Verificá con:

```promql
redis_up        # 1 = el exporter llega a Redis, 0 = no conecta
```

## Generar tráfico de prueba

Para ver datos en el panel de status sin usar la app manualmente:

```bash
# contra el gateway local
./generar-trafico-http.sh

# contra el server desplegado
BASE=http://capa8.servidin.net.ar ./generar-trafico-http.sh
```

Dispara automáticamente requests **2xx / 3xx / 4xx**. Para forzar un **5xx** real
no alcanza con datos inválidos (eso es 4xx): hay que provocar una falla de
infraestructura, p. ej. parar Postgres y pegarle a un endpoint que use la BD
(ver instrucciones al final del script).
