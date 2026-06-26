# Guión de defensa — Codemon (Facundo)

> Qué decir en cada slide + el código que conviene mostrar.
> Objetivo ~11 min. Las **notas del orador** del .pptx repiten lo esencial.
> ⚠️ Regla de oro: mi **Observer** es el de presencia/métricas, **no** el del motor de juego (ese es de un compañero).

---

## Slide 1 — Portada  (~20s)
> "Buenas. Voy a contar las **6 cosas que construí yo** en Codemon: el acceso seguro, la tienda y los pagos, el tiempo real, todo el despliegue con Docker, el audio y un mundo 3D. El motor de juego es de mis compañeros; yo me enfoqué en seguridad, infraestructura y experiencia."

## Slide 2 — Agenda  (~40s)
> "Estos son mis 6 bloques. A cada módulo lo voy a explicar igual: **qué problema resolvía, cómo lo hice, por qué así, qué patrón usé y dónde está el código**. A la derecha de cada fila ya ven el patrón asociado."

## Slide 3 — Arquitectura  (~60s)
> "El sistema tiene tres capas. **Front** en Angular, **back** en Spring Boot, e **infra** en Docker. Una request normal viaja así: Angular le pega con el token, pasa por un **interceptor JWT** en el front, llega al back donde un **filtro JWT** la valida, va al servicio y a Postgres o Redis. La presencia y el juego viajan por **WebSocket (STOMP)**. Todo esto corre en contenedores detrás de un nginx."

---

## Slide 4 — Autenticación y Sesión única  (~70s)  ⭐ mostrar código
> "El problema: una cuenta podía tener **varias sesiones abiertas a la vez**, y entrar desde una IP nueva no pedía nada. Lo resolví así: al loguear, si la IP no es de confianza mando un **código 2FA por mail**. Y cuando entrás, **echo las sesiones viejas**."

**Mostrar `AuthService.java:192`:**
```java
private void displaceExistingSessions(User user) {
    List<RefreshToken> active = refreshTokenRepository.findActiveByUserId(user.getId(), LocalDateTime.now());
    for (RefreshToken token : active) {
        token.setRevokedAt(now);
        token.setRevocationReason(RefreshToken.REASON_DISPLACED); // refresh queda muerto
        refreshTokenRepository.save(token);
        if (token.getAccessJti() != null)
            jwtBlacklistService.blacklist(token.getAccessJti(), jwtTokenProvider.getExpiryMs(), "DISPLACED"); // access a la blacklist (Redis)
    }
}
```
> "Acá hago **doble candado**: revoco el refresh token y meto el access (su `jti`) en una **blacklist en Redis**. Así el token viejo muere al instante, aunque todavía no haya expirado. Lo usé para garantizar **una cuenta = una sesión**."

**Patrón:** Chain of Responsibility (el filtro JWT se enchufa en la cadena de Spring Security) + Adapter (`User implements UserDetails`).

## Slide 5 — Login con Google (OAuth2)  (~60s)  ⭐ mostrar código
> "Querían entrar sin crear contraseña. Integré **Google con OAuth2**. Cuando Google confirma, mi handler emite **los mismos JWT** que el login normal."

**Mostrar `OAuth2SuccessHandler.java`:**
```java
AuthResponse tokens = authService.issueTokensAndTrustIp(principal.getUser(), clientIp, userAgent, acceptLanguage);
String redirectUrl = UriComponentsBuilder.fromUriString(frontendUrl + "/auth/callback")
        .queryParam("token", tokens.accessToken())
        .queryParam("refreshToken", tokens.refreshToken())
        .build().toUriString();
response.sendRedirect(redirectUrl);
```
> "La clave: **reutilizo `issueTokensAndTrustIp`**, el mismo emisor del login con password. Así la sesión única y las IPs de confianza también valen para Google, sin duplicar nada. Lo usé para tener un solo flujo de tokens en todo el sistema."

**Patrón:** Strategy/callback (`AuthenticationSuccessHandler`) + Adapter (`CustomOAuth2User`).

## Slide 6 — Mails (verificación, 2FA, reset)  (~50s)  ⭐ mostrar código
> "Hay que confirmar que el email sea real y dar segundo factor y recuperación. Centralicé todo en un **`EmailService`**."

**Mostrar `EmailService.java`:**
```java
public void send2FACode(String toEmail, String code) {
    SimpleMailMessage message = new SimpleMailMessage();
    message.setSubject("Your Codemon login code");
    message.setText("Your login code is: " + code +
        "\n\nThis code expires in 5 minutes and can only be used once.");
    mailSender.send(message);
}
```
> "Un solo punto de envío (**Facade**) con tres métodos: `sendVerificationCode`, `send2FACode`, `sendPasswordResetCode`. Lo usé para no repetir la config SMTP y para que los códigos **expiren en 5 minutos** — ventana de ataque corta."

---

## Slide 7 — Tienda: packs y carrusel 3D  (~60s)  ⭐ mostrar código
> "La apertura de un sobre tenía que sentirse como en el juego. Armé el catálogo con **carrusel de packs** y un **overlay de apertura por fases**."

**Mostrar `pack-opening-overlay.component.ts`:**
```ts
export type OpeningPhase = 'intro' | 'selector' | 'opening' | 'reveal' | 'pack-summary' | 'total-summary';

readonly revealRarity = computed(() => {
  const c = this.currentCard();
  return c ? this.rarityService.toNormalizedRarity(c.rarity) : 'common'; // el fondo cambia según rareza
});
```
> "Modelé la apertura como una **máquina de fases (State)**: intro → opening → reveal → resumen. Cada fase es independiente y testeable. El `card-reveal` anima carta por carta y el fondo cambia según la **rareza**. Lo usé para dar el efecto sorpresa sin acoplar la animación a la lógica de negocio."

## Slide 8 — Pagos con MercadoPago  (~50s)  ⭐ mostrar código
> "Para comprar monedas con dinero real, **sin tocar datos de tarjeta**, integré MercadoPago."

**Mostrar `MpPaymentController.java` (endpoints):**
```java
@PostMapping("/preference")  CreatePreferenceResponse createPreference(...)   // creo la preferencia de pago
@PostMapping("/webhook")     ResponseEntity<Void> webhook(...)                // MP me avisa (público, sin JWT)
@PostMapping("/confirm")     ResponseEntity<Void> confirmPayment(...)         // acredito monedas
@GetMapping("/history")      Page<PaymentHistoryResponse> getPaymentHistory(...)
```
> "El pago ocurre **en MercadoPago**; yo solo creo la preferencia y espero el **webhook**. Acredito las monedas **recién cuando la notificación está verificada**. Lo usé para sacarme de encima el riesgo de manejar tarjetas y para que no se regalen monedas."

**Patrón:** Gateway/Adapter (API externa) + Repository.

## Slide 9 — Presencia + métricas (Observer ★)  (~70s)  ⭐⭐ mostrar código
> "Quería saber en vivo **quién está online, ausente o jugando**, y exponerlo al monitoreo. Lo resolví con **eventos**: este es mi patrón **Observer**."

**Mostrar `WebSocketSessionListener.java:26`:**
```java
@EventListener
public void onSessionConnected(SessionConnectedEvent event) {
    Long userId = extractUserId(event.getUser());
    connectionService.onConnect(userId);   // marca online en Redis
}
@EventListener
public void onSessionDisconnect(SessionDisconnectEvent event) {
    connectionService.onDisconnect(userId);
}
```
> "Cuando alguien conecta o se desconecta por WebSocket, Spring dispara un evento y mis **`@EventListener` reaccionan solos**. Eso desacopla todo: el que conecta no sabe nada de Redis ni de métricas. Si mañana quiero un nuevo observador (por ejemplo, un log de auditoría), lo agrego sin tocar el código existente. **Este es mi Observer — el del motor de juego es de otro compañero.**"

---

## Slide 10 — Deploy: el problema de recursos  (~60s)
> "Levantar **todo** en mi notebook —api, front, postgres, redis, minio, prometheus, grafana— se comía la RAM. Mi solución: dejar la **infra pesada en el server** y levantar **solo api + front** localmente, conectándome a esa infra por un **túnel SSH**. Liviano y rápido."

## Slide 11 — Dockerfiles multi-stage  (~50s)  ⭐ mostrar código
> "Las imágenes son **multi-stage**: compilo en una imagen grande y copio solo el resultado a una chica."

**Mostrar `BE/Dockerfile`:**
```dockerfile
FROM maven:3.9.9-eclipse-temurin-21 AS builder   # STAGE 1: build pesado (descartable)
RUN mvn clean package -DskipTests
FROM eclipse-temurin:21-jre-alpine               # STAGE 2: solo JRE (liviano)
RUN adduser -S puchamon                          # usuario no-root = seguridad
COPY --from=builder /app/target/*.jar app.jar
HEALTHCHECK CMD wget --spider -q http://localhost:8080/actuator/health
```
> "La imagen final **no carga Maven ni Node**, solo el JAR y un JRE. Corre como **usuario no-root** por seguridad y tiene **healthcheck** para que Docker la reinicie si se cae. El front es igual: build con Node, sirve con nginx."

## Slide 12 — Compose: base + overlay  (~50s)  ⭐ mostrar código
> "Tengo un compose **base** con api + front, y un **overlay** que agrega la infra de producción **aislada** de la de testing de mis compañeros."

```bash
docker compose -f docker-compose.yml -f docker-compose.server.yml \
  --env-file .env.server up -d --build
```
> "Con **un solo comando** armo producción sin tocar el compose base. El overlay agrega postgres/redis/minio con nombres `_prod_` y red propia: aislamiento total. Lo usé para no pisar el entorno del equipo."

## Slide 13 — Conexión al server + recursos  (~60s)  ⭐ mostrar código
**Mostrar `tunnel.sh`:**
```bash
ssh -N -L 5433:localhost:5433 -L 6379:localhost:6379 -L 9000:localhost:9000 \
    -p 2222 sorias@capa8.servidin.net.ar
```
> "Las tres `-L` mapean **Postgres, Redis y MinIO del server a mi localhost**. Así desarrollo contra la infra real sin levantarla. Después, cada ajuste de recursos tiene su porqué: límite de RAM/CPU al contenedor, heap de la JVM al 70% del límite, Redis con `maxmemory` y `volatile-lru` para que **solo borre claves con TTL** (caché/presencia) y nunca datos de sesión."

## Slide 14 — Gateway HTTPS + Observabilidad  (~60s)
> "**nginx** es el único puerto público: termina el HTTPS y reenvía a la api y a MinIO; el WebSocket sube a `wss://`. Para ver qué pasa en prod uso **Prometheus + Grafana + cAdvisor**: CPU, RAM y usuarios online. Un problema real que resolví fue un **drift de Flyway** —migraciones salteadas en prod— que arreglé con backup y `OUT_OF_ORDER`."

---

## Slide 15 — Observabilidad: los 3 pilares  (~70s)
> "Observabilidad es poder responder *qué pasa adentro* mirando desde afuera. Se apoya en **3 pilares**: **métricas**, **trazas** y **logs**."
> "**Métricas** (resuelto): Micrometer expone todo en `/actuator/prometheus`, **Prometheus** lo scrapea y **Grafana** lo grafica; incluso percentiles de latencia p95/p99. Dicen *qué* pasa."
> "**Trazas** (lo nuevo que agregué): con Micrometer Tracing la API manda las trazas por **OTLP/HTTP a Tempo**. Me dejan seguir **un request punta a punta** y ver *dónde y por qué* se fue el tiempo."
> "**Logs** (parcial): hoy van a stdout, los leo con `docker logs`. El próximo paso es centralizarlos con **Loki**. Pero ya son correlacionables por `traceId`."
> "Lo potente: desde un **pico de latencia** en una métrica salto a la **traza exacta** que lo causó. Eso es observabilidad de verdad."

## Slide 16 — Cómo lo organicé: 5 dashboards + Tempo  (~50s)
> "Lo organicé en **5 dashboards provisionados como código** en Grafana: **Sistema** (JVM y latencia), **Contenedores** (CPU/RAM con cAdvisor), **PostgreSQL**, **Redis** y **Negocio** (online, ingresos, packs, partidas)."
> "El flujo de trazas es: Spring → **OTLP :4318** → **Tempo :3200** → Grafana."
> "Y la regla de qué visual usar: un **número acumulado** → *Stat*; **evolución en el tiempo** → *Time series*; **% de un máximo** (Redis sobre 256 MB) → *Gauge*; un **listado** → *Table*."
> *(Si tenés Grafana abierto: mostrá el dashboard de Negocio y después una traza en Tempo.)*

## Slide 17 — Audio / UX  (~40s)  ⭐ mostrar código
> "El juego estaba mudo. Hice un **`AudioService`** que centraliza música y efectos."

**Mostrar `audio.service.ts`:**
```ts
private readonly musicCache = new Map<string, HTMLAudioElement>();  // cache: no recrea audios
private readonly sfxCache   = new Map<string, HTMLAudioElement>();
playMusic(src: string, loop = true, fadeInMs = 0, fadeOutMs = 0): void { /* fade entre pistas */ }
```
> "Un único servicio (**Singleton**) con **caché** de audios, **fade** entre pistas, y un truco: como los navegadores bloquean el autoplay, **reanudo el audio en el primer click** del usuario. Lo usé para sumar feedback sonoro sin trabar la UI."

## Slide 18 — Mundo 3D + MinIO  (~30s, salteable)
> "Como extra hice un **museo 3D** de los Pokémon Gen1 con Three.js. Armé un **pipeline propio** para convertir los modelos oficiales a `.glb` y los serví desde **MinIO** para no engordar el front. Lo **archivé** al final para enfocarme en lo evaluable, pero el pipeline y el servir assets desde MinIO fueron lo valioso."

---

## Slide 19 — Patrones (síntesis)  (~40s)
> "Resumen de los patrones que apliqué y dónde. El más representativo es el **Observer** de presencia. Recalco: **no** es el del motor de juego."

## Slide 20 — Cierre  (~20s)
> "En números: 421 archivos Java, 57 migraciones, 6 bloques míos, 10 patrones. Mi foco fue **acceso seguro, economía real, tiempo real y una puesta en producción liviana y monitoreada**. ¡Gracias! ¿Preguntas?"

---

## Por si preguntan (preparado)
- **¿Por qué blacklist en Redis y no solo revocar el refresh?** El access token es stateless y dura 15 min; sin blacklist seguiría siendo válido hasta expirar. Redis lo invalida ya.
- **¿Por qué reutilizás el emisor de tokens en Google?** Para que sesión única, IPs de confianza y login events apliquen igual sin duplicar lógica.
- **¿Por qué webhook en MercadoPago y no confiar en el front?** El front puede mentir; la notificación server-to-server verificada es la fuente de verdad.
- **¿Por qué infra en el server y no local?** RAM/CPU: 8-9 contenedores ahogan la notebook; api+front + túnel SSH es liviano.
- **Tu Observer vs el del motor:** el mío reacciona a eventos de **sesión WebSocket** (presencia/métricas). El del motor (`GameEventPublisher`) es de un compañero.
