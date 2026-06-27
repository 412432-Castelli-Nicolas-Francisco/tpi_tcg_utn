# Presentación de defensa — Codemon (Facundo)

Archivo: **`Codemon_Aporte_Facundo.pptx`** (16 slides, ~10-12 min).
Regenerar tras editar `deck.js`: `node deck.js`

## Cómo poner los GIFs (recuadros morados "GIF")
Cada recuadro punteado morado es una zona para soltar un GIF. En PowerPoint:
1. Insertar → Imágenes → Este dispositivo → elegí el `.gif`.
2. Ubicalo encima del recuadro y ajustá tamaño.
3. Los GIF se animan en **PowerPoint 365** (en versiones viejas o PDF quedan fijos).

Dónde buscar GIFs libres: Giphy / Tenor (buscá los términos sugeridos). Evitá sprites con copyright si la entrega es pública.

## GIF sugerido por slide
| Slide | Idea de GIF (término de búsqueda) |
|---|---|
| 4 Sesión única | "pokemon tackle" / empujón (1 cuenta = 1 sesión) |
| 5 Google login | "google login" / puerta abriéndose |
| 6 Mails | "email sending" / sobre volando |
| 7 Pagos | "coin spinning" / caja registradora |
| 8 Presencia | "radar blip" / puntos online en mapa |
| 13 Observabilidad | "grafana dashboard" / gráficos en vivo |
| 14 Mundo 3D | "3d model rotating" / pokémon girando |

## Tiempos sugeridos (objetivo ~11 min)
| Slides | Tema | Min |
|---|---|---|
| 1-2 | Intro + agenda | 1.0 |
| 3 | Arquitectura | 1.0 |
| 4-6 | Auth (sesión, Google, mails) | 3.0 |
| 7 | Pagos | 1.0 |
| 8 | Presencia (Observer ★) | 1.5 |
| 9-13 | Docker / Deploy | 3.0 |
| 14 | Mundo 3D (si hay tiempo) | 0.5 |
| 15-16 | Patrones + cierre | 1.0 |

## Para mostrar código en vivo (defensa oral)
Tené el IDE abierto en:
- `BE/.../auth/service/AuthService.java:192` → `displaceExistingSessions()` (sesión única)
- `BE/.../shared/presence/WebSocketSessionListener.java:26` → `@EventListener` (tu Observer)
- `docker-compose.server.yml` y `tunnel.sh` → historia del deploy

⚠️ Recordá: tu **Observer** es el de presencia/métricas, NO el `GameEventPublisher` del motor (ese es de un compañero).

> Las notas del orador de cada slide (Vista del Presentador) tienen qué decir y qué abrir.
