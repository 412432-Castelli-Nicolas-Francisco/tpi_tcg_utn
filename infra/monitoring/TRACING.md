# Trazabilidad distribuida — Grafana Tempo

Las trazas muestran el recorrido **end-to-end** de un request atravesando la API
(controller → service → DB → Redis → MinIO), span por span, con el tiempo que
tardó cada paso. Es el tercer pilar de la observabilidad junto a métricas
(Prometheus) y logs.

## Cómo verlas en Grafana

1. Grafana → menú lateral (☰) → **Explore**.
2. Arriba a la izquierda, en el selector de datasource, elegí **Tempo**.
3. Pestaña **Search** (formulario, NO hace falta escribir código):
   - *Service Name*: `codemon-api`
   - *Span Name* / *Duration* / *Tags*: opcionales para filtrar.
   - **Run query**.
4. Click en una traza de la lista → se abre el **waterfall** (spans en cascada).

> Para búsquedas más finas existe la pestaña **TraceQL**, donde sí se escribe una
> query. Es OPCIONAL. Abajo dejo ejemplos listos para copiar y pegar ahí.

---

## Ejemplos TraceQL (pestaña "TraceQL")

> ⚠️ Los nombres exactos de spans/rutas dependen de cómo Micrometer nombre cada
> endpoint en runtime. Si una query no devuelve nada, abrí primero una traza
> cualquiera desde **Search** para ver el nombre real del span y ajustá el filtro.

### Básicas

```traceql
# Todas las trazas de la API
{ resource.service.name = "codemon-api" }
```

```traceql
# Requests lentos (más de 500 ms) — para encontrar cuellos de botella
{ resource.service.name = "codemon-api" && duration > 500ms }
```

```traceql
# Solo trazas con error (5xx / excepciones)
{ resource.service.name = "codemon-api" && status = error }
```

### Por flujo de negocio (los buenos para la defensa)

```traceql
# Login — ver cuánto tarda auth: validación + Postgres (usuario) + Redis (sesión)
{ span.http.route =~ ".*auth.*" }
```

```traceql
# Compra / opening de packs — la transacción más rica (varias queries a DB)
{ span.http.route =~ ".*(shop|pack|purchase|payment).*" }
```

```traceql
# Presencia online (heartbeat FE cada 30s) — camino corto API → Redis
{ span.http.route =~ ".*presence.*" }
```

### Por dependencia (dónde se va el tiempo)

```traceql
# Spans que tocan Postgres — útil para ver queries lentas dentro de un request
{ span.db.system = "postgresql" }
```

```traceql
# Requests lentos QUE ADEMÁS pegan a la DB (combina filtros)
{ resource.service.name = "codemon-api" && span.db.system = "postgresql" && duration > 1s }
```

```traceql
# Un endpoint puntual por ruta exacta (ajustá la ruta a la real)
{ span.http.route = "/api/auth/login" }
```

---

## Qué mostrar en la defensa

1. **Login** (`Search` con service `codemon-api`, o el TraceQL de `auth`): abrí el
   waterfall y señalá el span de Postgres vs el de Redis — se ve dónde se gasta el
   tiempo del login.
2. **Compra de pack**: el waterfall más largo, con varias queries a DB en cascada.
   Ideal para explicar "el request entró acá y viajó por estas capas".
3. **Un request lento** (`duration > 500ms`): muestra el valor real del tracing —
   la métrica te dice *que* está lento, la traza te dice *por qué*.
