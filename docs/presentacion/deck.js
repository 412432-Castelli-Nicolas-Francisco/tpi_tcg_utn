const pptxgen = require("pptxgenjs");

/* ════════════════ TEMA ════════════════ */
const C = {
  bg:    "0E1430", bg2: "131B3D",
  panel: "1C2750", panel2: "27356A",
  fe:    "4DA3FF", be: "FFCB05", inf: "2EC4B6",
  red:   "FF5D73", green: "3DDC97", purple: "B388FF",
  text:  "F5F7FA", muted: "9FB0CC", line: "33427A",
};
const FH = "Cambria", FB = "Calibri", MONO = "Consolas";
const W = 13.333, Hh = 7.5;

const pres = new pptxgen();
pres.defineLayout({ name: "WIDE", width: W, height: Hh });
pres.layout = "WIDE";
pres.author = "Facundo Soria";
pres.title = "Aporte a Codemon - Facundo Soria";

const shadow = () => ({ type: "outer", color: "000000", blur: 9, offset: 3, angle: 90, opacity: 0.35 });
let pageNo = 0;

function pokeball(s, x, y, d, faint) {
  const op = faint ? 0.10 : 1;
  s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: C.red, transparency: faint ? 90 : 0 }, line: { color: C.line, width: 1, transparency: faint ? 70 : 0 } });
  if (!faint) {
    s.addShape(pres.shapes.OVAL, { x: x + d*0.36, y: y + d*0.36, w: d*0.28, h: d*0.28, fill: { color: C.text }, line: { color: C.bg, width: d*4 } });
  }
}

function footer(s, label) {
  pageNo++;
  s.addShape(pres.shapes.OVAL, { x: 12.55, y: 7.02, w: 0.18, h: 0.18, fill: { color: C.red } });
  s.addText(String(pageNo).padStart(2, "0"), { x: 11.6, y: 6.95, w: 0.85, h: 0.32, align: "right", margin: 0, fontFace: FB, fontSize: 10, color: C.muted });
  if (label) s.addText(label, { x: 0.7, y: 6.95, w: 7, h: 0.32, margin: 0, fontFace: FB, fontSize: 10, color: C.muted, charSpacing: 1 });
}

function chip(s, x, y, kind) {
  const map = { FE: [C.fe, "FE"], BE: [C.be, "BE"], IN: [C.inf, "IN"] };
  const [col, lbl] = map[kind];
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w: 0.46, h: 0.3, rectRadius: 0.05, fill: { color: col } });
  s.addText(lbl, { x, y, w: 0.46, h: 0.3, align: "center", valign: "middle", margin: 0, fontFace: FB, fontSize: 10.5, bold: true, color: "0E1430" });
}

function gifZone(s, x, y, w, h, idea) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.08,
    fill: { color: C.bg2 }, line: { color: C.purple, width: 1.5, dashType: "dash" } });
  s.addText("GIF", { x, y: y + 0.12, w, h: 0.3, align: "center", margin: 0, fontFace: FB, fontSize: 12, bold: true, color: C.purple, charSpacing: 3 });
  s.addText(idea, { x: x + 0.2, y: y + 0.45, w: w - 0.4, h: h - 0.6, align: "center", valign: "middle", margin: 0, fontFace: FB, fontSize: 11, italic: true, color: C.muted });
}

function base(title, kicker, kColor) {
  const s = pres.addSlide();
  s.background = { color: C.bg };
  pokeball(s, 11.3, -1.2, 3.2, true);
  if (kicker) s.addText(kicker.toUpperCase(), { x: 0.7, y: 0.42, w: 11.5, h: 0.3, margin: 0, fontFace: FB, fontSize: 12, bold: true, color: kColor || C.be, charSpacing: 3 });
  if (title) s.addText(title, { x: 0.7, y: 0.72, w: 12.2, h: 0.85, margin: 0, fontFace: FH, fontSize: 29, bold: true, color: C.text });
  return s;
}

/* ─────────── MODULE SLIDE: problema / cómo / por qué / patrón / dónde / gif ─────────── */
function moduleSlide(o) {
  const s = base(o.title, o.kicker, o.kColor);

  // PROBLEMA (full width)
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.7, y: 1.55, w: 11.93, h: 0.82, rectRadius: 0.08, fill: { color: C.panel }, shadow: shadow() });
  s.addText("PROBLEMA", { x: 0.92, y: 1.66, w: 2, h: 0.26, margin: 0, fontFace: FB, fontSize: 11, bold: true, color: C.red, charSpacing: 2 });
  s.addText(o.problem, { x: 0.92, y: 1.92, w: 11.5, h: 0.42, margin: 0, fontFace: FB, fontSize: 13, color: C.text });

  // CÓMO (left)
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.7, y: 2.5, w: 7.0, h: 2.95, rectRadius: 0.08, fill: { color: C.panel }, shadow: shadow() });
  s.addText("CÓMO LO HICE", { x: 0.92, y: 2.62, w: 6, h: 0.28, margin: 0, fontFace: FB, fontSize: 12, bold: true, color: C.inf, charSpacing: 1 });
  s.addText(o.how.map(t => ({ text: t, options: { bullet: { type: "number" }, breakLine: true, paraSpaceAfter: 7 } })),
    { x: 0.98, y: 2.98, w: 6.55, h: 2.42, margin: 0, fontFace: FB, fontSize: 12.5, color: C.text });

  // POR QUÉ (left bottom, tinted)
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.7, y: 5.55, w: 7.0, h: 1.2, rectRadius: 0.08, fill: { color: C.panel2 }, shadow: shadow() });
  s.addText("POR QUÉ", { x: 0.92, y: 5.66, w: 3, h: 0.26, margin: 0, fontFace: FB, fontSize: 11, bold: true, color: C.green, charSpacing: 2 });
  s.addText(o.why, { x: 0.92, y: 5.92, w: 6.6, h: 0.78, margin: 0, fontFace: FB, fontSize: 12, color: C.text });

  // GIF zone (right top)
  gifZone(s, 7.95, 2.5, 4.68, 1.45, o.gif);

  // PATRÓN (right mid)
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 7.95, y: 4.05, w: 4.68, h: 1.15, rectRadius: 0.08, fill: { color: C.panel }, shadow: shadow() });
  s.addText("PATRÓN APLICADO", { x: 8.15, y: 4.16, w: 4, h: 0.26, margin: 0, fontFace: FB, fontSize: 11, bold: true, color: C.be, charSpacing: 1 });
  s.addText(o.pattern, { x: 8.15, y: 4.42, w: 4.3, h: 0.74, margin: 0, fontFace: FB, fontSize: 11.5, color: C.text });

  // DÓNDE (right bottom)
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 7.95, y: 5.3, w: 4.68, h: 1.45, rectRadius: 0.08, fill: { color: C.panel }, shadow: shadow() });
  s.addText("DÓNDE ESTÁ EL CÓDIGO", { x: 8.15, y: 5.4, w: 4, h: 0.26, margin: 0, fontFace: FB, fontSize: 10.5, bold: true, color: C.muted, charSpacing: 1 });
  let wy = 5.72;
  o.where.forEach(w0 => {
    chip(s, 8.15, wy, w0.k);
    s.addText(w0.p, { x: 8.7, y: wy - 0.03, w: 3.8, h: 0.36, margin: 0, valign: "middle", fontFace: MONO, fontSize: 9, color: C.text });
    wy += 0.245;
  });
  if (o.notes) s.addNotes(o.notes);
  footer(s, o.kicker);
  return s;
}

/* ════════════════ 1. PORTADA ════════════════ */
{
  const s = pres.addSlide();
  s.background = { color: C.bg };
  pokeball(s, 9.9, 3.7, 4.6);
  s.addText("DEFENSA · TPI PROGRAMACIÓN III", { x: 0.9, y: 1.5, w: 9, h: 0.4, margin: 0, fontFace: FB, fontSize: 14, bold: true, color: C.be, charSpacing: 3 });
  s.addText("Mi aporte a Codemon", { x: 0.9, y: 2.0, w: 9, h: 1.2, margin: 0, fontFace: FH, fontSize: 50, bold: true, color: C.text });
  s.addText("Autenticación · Pagos · Tiempo real · Despliegue Docker", { x: 0.9, y: 3.35, w: 8.6, h: 0.5, margin: 0, fontFace: FB, fontSize: 17, color: C.muted });
  s.addText([{ text: "Facundo Soria", options: { bold: true, color: C.text } }, { text: "   ·   facundo.cba2@gmail.com", options: { color: C.muted } }],
    { x: 0.9, y: 5.7, w: 9, h: 0.5, margin: 0, fontFace: FB, fontSize: 16 });
  s.addNotes("Presentate (30s). Frase de apertura sugerida: 'Voy a contar las 5 cosas que construí yo: el acceso seguro, los pagos, el tiempo real, y toda la puesta en producción con Docker.' Aclarar: el motor de juego es de mis compañeros.");
}

/* ════════════════ 2. AGENDA ════════════════ */
{
  const s = base("Qué construí yo", "Mapa de la charla");
  const items = [
    ["1", "Auth & Seguridad", "Sesión única · 2FA por IP · Google · mails", C.be, "Chain of Resp. · Adapter"],
    ["2", "Tienda & Pagos", "Packs · carrusel 3D · reveal · MercadoPago", C.be, "Gateway · State"],
    ["3", "Presencia + métricas", "Quién está online, en vivo", C.inf, "Observer ★"],
    ["4", "Despliegue con Docker", "Infra en server · api+front liviano · HTTPS", C.inf, "Infra as Code · Proxy"],
    ["5", "Audio / UX", "Música y efectos del juego", C.fe, "Singleton · Cache"],
    ["6", "Mundo 3D + MinIO", "Museo Gen1 (extra, archivado)", C.fe, "Pipeline / ETL"],
  ];
  let y = 1.55;
  items.forEach(([n, t, d, col, pat]) => {
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.7, y, w: 11.93, h: 0.78, rectRadius: 0.08, fill: { color: C.panel }, shadow: shadow() });
    s.addShape(pres.shapes.OVAL, { x: 0.95, y: y + 0.17, w: 0.46, h: 0.46, fill: { color: col } });
    s.addText(n, { x: 0.95, y: y + 0.17, w: 0.46, h: 0.46, align: "center", valign: "middle", margin: 0, fontFace: FH, fontSize: 18, bold: true, color: "0E1430" });
    s.addText(t, { x: 1.65, y: y + 0.1, w: 5.6, h: 0.36, margin: 0, fontFace: FH, fontSize: 17, bold: true, color: C.text });
    s.addText(d, { x: 1.65, y: y + 0.44, w: 6.3, h: 0.3, margin: 0, fontFace: FB, fontSize: 11.5, color: C.muted });
    s.addText(pat, { x: 8.0, y: y + 0.24, w: 4.4, h: 0.32, align: "right", margin: 0, fontFace: FB, fontSize: 11, italic: true, color: col });
    y += 0.85;
  });
  s.addText("Cada módulo lo explico igual: problema → cómo → por qué → patrón → dónde está el código.", { x: 0.7, y: 6.7, w: 11.9, h: 0.3, margin: 0, fontFace: FB, fontSize: 11.5, italic: true, color: C.muted });
  footer(s, "Agenda");
  s.addNotes("Mostrá la estructura repetible. A la derecha de cada fila está el patrón, para que ya queden anclados módulo↔patrón.");
}

/* ════════════════ 3. ARQUITECTURA ════════════════ */
{
  const s = base("Dónde vive mi código: Front · Back · Infra", "Arquitectura");
  const cols = [
    { x: 0.7, col: C.fe, head: "FRONTEND (Angular)", items: ["features/auth (login, 2FA,", "  verify, oauth-callback)", "features/wallet (monedas)", "guards · JWT interceptor", "heartbeat de presencia (30s)"] },
    { x: 4.92, col: C.be, head: "BACKEND (Spring Boot)", items: ["auth/ AuthService, Jwt,", "  OAuth2Handler, EmailService", "shop/ MpPaymentController", "presence/ WebSocketListener", "metrics/ CodemonMetrics", "Flyway V42/V44/V45"] },
    { x: 9.14, col: C.inf, head: "INFRA (Docker/DevOps)", items: ["compose base + server.yml", "nginx gateway HTTPS", "MinIO (modelos/cartas)", "Prometheus+Grafana+cAdvisor", "Tempo (trazas OTLP)", "PostgreSQL · Redis"] },
  ];
  cols.forEach(({ x, col, head, items }) => {
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.85, w: 3.95, h: 4.55, rectRadius: 0.08, fill: { color: C.panel }, shadow: shadow() });
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x + 0.22, y: 2.07, w: 3.51, h: 0.55, rectRadius: 0.06, fill: { color: col } });
    s.addText(head, { x: x + 0.22, y: 2.07, w: 3.51, h: 0.55, align: "center", valign: "middle", margin: 0, fontFace: FB, fontSize: 13, bold: true, color: "0E1430" });
    s.addText(items.map(t => ({ text: t, options: { breakLine: true, paraSpaceAfter: 6 } })),
      { x: x + 0.28, y: 2.82, w: 3.5, h: 3.45, margin: 0, fontFace: MONO, fontSize: 10.5, color: C.text });
  });
  s.addShape(pres.shapes.LINE, { x: 4.67, y: 4.1, w: 0.22, h: 0, line: { color: C.muted, width: 2, beginArrowType: "triangle", endArrowType: "triangle" } });
  s.addShape(pres.shapes.LINE, { x: 8.89, y: 4.1, w: 0.22, h: 0, line: { color: C.muted, width: 2, beginArrowType: "triangle", endArrowType: "triangle" } });
  gifZone(s, 0.7, 6.5, 11.93, 0.0 + 0.0 + 0, "");
  s.addText("Una request: Angular → interceptor JWT → filtro JWT (Spring) → servicio → Postgres/Redis. Presencia y juego van por WebSocket (STOMP).",
    { x: 0.7, y: 6.55, w: 11.93, h: 0.5, margin: 0, fontFace: FB, fontSize: 12, italic: true, color: C.muted });
  footer(s, "Arquitectura");
  s.addNotes("Recorré el flujo de una request de izquierda a derecha. Es el mapa mental que vas a usar el resto de la charla.");
}

/* ════════════════ 4-8 MÓDULOS ════════════════ */
moduleSlide({
  kicker: "Bloque 1 · Seguridad", title: "Autenticación y Sesión única",
  problem: "Una cuenta podía tener varias sesiones abiertas a la vez, y entrar desde una IP desconocida no pedía verificación.",
  how: [
    "Login valida credenciales y registra el evento (IP, user-agent, idioma).",
    "Si la IP no es de confianza → código 2FA por mail antes de entrar.",
    "Al confirmar, displaceExistingSessions() revoca los refresh tokens (reason=DISPLACED).",
    "El access viejo (su jti) entra en una blacklist Redis: muere al instante.",
    "La IP se marca confiable N días para no re-pedir 2FA.",
  ],
  why: "Seguridad de cuenta: si te roban la sesión, al re-loguear vos echás al intruso. La blacklist evita que un token robado siga vivo aunque no haya expirado.",
  gif: "Pokémon usando 'Placaje' para echar a otro del tablero (idea: 1 cuenta = 1 sesión)",
  pattern: "Chain of Responsibility (filtro JWT en la cadena de Spring Security) · Adapter (User→UserDetails)",
  where: [
    { k: "BE", p: "AuthService.java:192 (displace…)" },
    { k: "BE", p: "JwtAuthenticationFilter.java" },
    { k: "BE", p: "V42 trusted_ips · V44 displacement" },
    { k: "FE", p: "session-displaced.component.ts" },
  ],
  notes: "Abrí AuthService.java:192 en vivo si te lo piden. Clave: doble candado — refresh revocado + access en blacklist.",
});

moduleSlide({
  kicker: "Bloque 1 · Seguridad", title: "Login con Google (OAuth2)",
  problem: "Los usuarios querían entrar sin crear contraseña; había que integrar un proveedor externo de identidad de forma segura.",
  how: [
    "Spring inicia el flujo en /oauth2/authorization/google.",
    "OAuth2UserService recibe el perfil de Google y lo mapea a un usuario propio (lo crea si no existe).",
    "Se vincula la cuenta externa en user_oauth_account (V29).",
    "OAuth2SuccessHandler emite los MISMOS JWT que el login normal.",
    "Redirige al front a /auth/callback?token=…&refreshToken=…",
  ],
  why: "Reutilizo el mismo emisor de tokens (issueTokensAndTrustIp), así la sesión única y las IPs de confianza también aplican al login con Google. Cero duplicación.",
  gif: "Logo de Google + un Pokémon entrando por una puerta (login sin password)",
  pattern: "Strategy / callback hook (AuthenticationSuccessHandler) · Adapter (CustomOAuth2User→OAuth2User)",
  where: [
    { k: "BE", p: "OAuth2SuccessHandler.java" },
    { k: "BE", p: "OAuth2UserService.java" },
    { k: "BE", p: "V29__oauth2_user.sql" },
    { k: "FE", p: "oauth-callback.component.ts" },
  ],
  notes: "Recalcá la reutilización del emisor de tokens. Mostrá el redirect con los query params.",
});

moduleSlide({
  kicker: "Bloque 1 · Seguridad", title: "Envío de correos (verificación · 2FA · reset)",
  problem: "Había que confirmar que el email fuera real y dar un segundo factor / recuperar contraseña por un canal externo.",
  how: [
    "EmailService centraliza el envío vía JavaMailSender (SMTP por properties).",
    "Registro: sendVerificationCode() guarda y manda un código (email_verification).",
    "IP nueva o 2FA activo: send2FACode() envía el código del desafío.",
    "Olvidé mi contraseña: sendPasswordResetCode() con código temporal (V33).",
    "Los códigos expiran; reenvío controlado (V22) para no spamear.",
  ],
  why: "Un único punto de envío (Facade) evita repetir configuración SMTP y plantillas. Códigos con expiración = ventana de ataque corta.",
  gif: "Un sobre/carta volando (idea: el mail llega al usuario)",
  pattern: "Facade / Service (un solo punto de envío) · Singleton + DI (bean Spring)",
  where: [
    { k: "BE", p: "EmailService.java (send2FA/verif/reset)" },
    { k: "BE", p: "EmailVerificationService.java" },
    { k: "BE", p: "V2 · V22 · V33 (Flyway)" },
    { k: "FE", p: "verify-email.component.ts" },
  ],
  notes: "Mostrá los 3 métodos send* de EmailService. Si preguntan por 'el mail del F2F', es este servicio de correo.",
});

moduleSlide({
  kicker: "Bloque 2 · Tienda", title: "Tienda: apertura de packs y carrusel 3D",
  problem: "Abrir un sobre tenía que sentirse como en el juego real: con suspenso, animación por rareza y un catálogo de packs atractivo.",
  how: [
    "Catálogo con carrusel de packs (pack-carousel) y estanterías por categoría.",
    "Al comprar, un overlay de apertura maneja fases: intro → opening → reveal → resumen.",
    "card-reveal anima carta por carta; el fondo cambia según la rareza (RarityService).",
    "El front pide al back abrir el pack y recibe las cartas obtenidas.",
    "Historial de compras (purchase-history) lista lo adquirido.",
  ],
  why: "Separé la apertura en una máquina de fases (State): cada etapa es independiente y testeable, y el reveal por rareza da el 'efecto sorpresa' sin acoplar la lógica de negocio a la animación.",
  gif: "Apertura de un sobre de cartas con destello dorado (idea: pack opening)",
  pattern: "State (fases del overlay) · Service (RarityService) · Component composition (Angular)",
  where: [
    { k: "FE", p: "shop/components/pack-opening-overlay" },
    { k: "FE", p: "shop/components/pack-carousel" },
    { k: "FE", p: "shop/components/card-reveal" },
    { k: "FE", p: "shop/services/rarity.service.ts" },
  ],
  notes: "Mostrá el enum OpeningPhase (intro|opening|reveal|summary). Es tu aporte FE más visual: contá el efecto por rareza. Sos el autor #1 de packs/carrusel.",
});

moduleSlide({
  kicker: "Bloque 2 · Pagos", title: "Pagos con MercadoPago",
  problem: "Los jugadores querían comprar monedas con dinero real, sin que nuestro servidor manejara datos de tarjeta.",
  how: [
    "El front pide un paquete; el back crea una preferencia de pago en MercadoPago.",
    "El usuario paga en el checkout de MercadoPago (no vemos la tarjeta).",
    "MercadoPago notifica el resultado; MpPaymentController valida y registra (V26/V28).",
    "Al aprobarse, se acreditan las monedas en la wallet.",
    "Paquetes y precios definidos por migración (V27/V47).",
  ],
  why: "Delegar el cobro en MercadoPago saca de encima el riesgo de PCI/tarjetas. Acreditamos SOLO tras la notificación verificada = no se regalan monedas.",
  gif: "Moneda Pokémon (🪙) girando / caja registradora (idea: compra)",
  pattern: "Gateway / Adapter (integración con API externa) · Repository (persistencia de pagos)",
  where: [
    { k: "BE", p: "MpPaymentController.java" },
    { k: "BE", p: "shop/ service" },
    { k: "BE", p: "V26 · V27 · V28 (Flyway)" },
    { k: "FE", p: "features/wallet" },
  ],
  notes: "Enfatizá: acreditamos recién tras la notificación verificada. Mostrá MpPaymentController.",
});

moduleSlide({
  kicker: "Bloque 3 · Tiempo real", title: "Presencia online + métricas  (Observer ★)",
  problem: "Queríamos saber en vivo quién está online, ausente o jugando, y exponer esas métricas al panel de monitoreo.",
  how: [
    "El front manda un heartbeat por WebSocket cada 30s mientras está activo.",
    "WebSocketSessionListener escucha SessionConnected/Disconnect con @EventListener.",
    "PresenceService guarda active/away/in_game en Redis con TTL.",
    "WebSocketMetricsListener actualiza contadores Prometheus al conectar/desconectar.",
    "CodemonMetrics expone codemon_users_online/away/in_game para Grafana.",
  ],
  why: "Usé eventos (Observer) para desacoplar: el que conecta no sabe nada de Redis ni de métricas; los listeners reaccionan solos. Agregar un nuevo 'observador' no toca el código existente.",
  gif: "Radar / puntos verdes encendiéndose en un mapa (idea: usuarios online en vivo)",
  pattern: "★ Observer (GoF): @EventListener reacciona a eventos de sesión. ESTE es MI Observer — no el del motor de juego (ese es de un compañero).",
  where: [
    { k: "BE", p: "WebSocketSessionListener.java:26" },
    { k: "BE", p: "WebSocketMetricsListener.java:16" },
    { k: "BE", p: "PresenceService.java" },
    { k: "FE", p: "presence heartbeat service" },
  ],
  notes: "Tu slide clave para 'patrones'. Mostrá los @EventListener en WebSocketSessionListener.java:26. Aclará SIEMPRE que tu Observer es este, no GameEventPublisher.",
});

/* ════════════════ 9. DOCKER — la idea ════════════════ */
{
  const s = base("Despliegue: el problema de los recursos", "Bloque 4 · Docker / Deploy", C.inf);
  // antes
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.7, y: 1.75, w: 5.85, h: 4.6, rectRadius: 0.1, fill: { color: C.panel }, shadow: shadow() });
  s.addText("❌ LEVANTAR TODO LOCAL", { x: 0.95, y: 1.95, w: 5.4, h: 0.4, margin: 0, fontFace: FB, fontSize: 15, bold: true, color: C.red });
  s.addText([
    "api + front + postgres + redis + minio +", "prometheus + grafana + exporters…",
    "", "→ 8-9 contenedores en tu notebook", "→ se come la RAM y la CPU", "→ build lento, todo se arrastra",
  ].map((t,i)=>({text:t,options:{breakLine:true,paraSpaceAfter:5, color: i>=3?C.muted:C.text}})),
    { x: 0.95, y: 2.5, w: 5.4, h: 3.6, margin: 0, fontFace: FB, fontSize: 13.5 });

  // despues
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 6.78, y: 1.75, w: 5.85, h: 4.6, rectRadius: 0.1, fill: { color: C.panel2 }, shadow: shadow() });
  s.addText("✅ MI SOLUCIÓN", { x: 7.03, y: 1.95, w: 5.4, h: 0.4, margin: 0, fontFace: FB, fontSize: 15, bold: true, color: C.green });
  s.addText([
    "Infra PESADA en el server:", "  postgres · redis · minio (datos prod)",
    "", "En local solo levanto api + front", "y me conecto a la infra por túnel SSH",
    "", "→ liviano, build rápido, RAM libre", "→ stack prod aislado del de testing",
  ].map((t,i)=>({text:t,options:{breakLine:true,paraSpaceAfter:4, color: (i===0||i===3||i===4)?C.text:(i>=6?C.green:C.muted), bold:(i===0||i===3)}})),
    { x: 7.03, y: 2.5, w: 5.4, h: 3.6, margin: 0, fontFace: FB, fontSize: 13 });
  footer(s, "Docker / Deploy");
  s.addNotes("Esta es la historia que querías contar: por qué primero armaste la infra de back en el server. Local pesado = inviable; entonces la DB/Redis/MinIO viven en el server y vos solo corrés api+front. El túnel SSH te conecta a esa infra.");
}

/* ════════════════ 10. DOCKERFILES ════════════════ */
{
  const s = base("Dockerfiles multi-stage (imágenes livianas)", "Bloque 4 · Docker / Deploy", C.inf);
  const cards = [
    { x: 0.7, head: "API · Spring Boot", col: C.be, lines: [
      "STAGE 1 — build", "  maven:3.9 + temurin-21", "  mvn package (cachea deps con pom)",
      "STAGE 2 — runtime", "  temurin-21-JRE-alpine (chica)", "  usuario no-root 'puchamon'",
      "  HEALTHCHECK /actuator/health", "  JVM: MaxRAMPercentage=70" ] },
    { x: 6.78, head: "FRONT · Angular", col: C.fe, lines: [
      "STAGE 1 — build", "  node:20-alpine", "  npm ci + build --prod",
      "STAGE 2 — serve", "  nginx:1.27-alpine", "  copia dist/FE/browser",
      "  nginx.conf (SPA + proxy)", "  charset utf-8 (fix emoji 🪙)" ] },
  ];
  cards.forEach(({x,head,col,lines})=>{
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.8, w: 5.85, h: 4.55, rectRadius: 0.1, fill: { color: C.panel }, shadow: shadow() });
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x+0.22, y: 2.0, w: 5.41, h: 0.5, rectRadius: 0.06, fill: { color: col } });
    s.addText(head, { x: x+0.22, y: 2.0, w: 5.41, h: 0.5, align:"center", valign:"middle", margin:0, fontFace: FB, fontSize: 14, bold: true, color: "0E1430" });
    s.addText(lines.map(t=>({text:t,options:{breakLine:true,paraSpaceAfter:5, bold:/STAGE/.test(t), color:/STAGE/.test(t)?col:C.text}})),
      { x: x+0.35, y: 2.7, w: 5.3, h: 3.5, margin:0, fontFace: MONO, fontSize: 11.5 });
  });
  s.addText("Multi-stage = compilo en una imagen grande y solo copio el resultado a una chica → la imagen final no carga Maven/Node.", { x: 0.7, y: 6.45, w: 11.93, h: 0.45, margin:0, fontFace: FB, fontSize: 11.5, italic: true, color: C.muted });
  footer(s, "Docker / Deploy");
  s.addNotes("Explicá multi-stage: build pesado descartable + runtime liviano. Usuario no-root = seguridad. Healthcheck = Docker reinicia si la app muere.");
}

/* ════════════════ 11. COMPOSE base + overlay ════════════════ */
{
  const s = base("Compose: base + overlay de servidor", "Bloque 4 · Docker / Deploy", C.inf);
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.7, y: 1.8, w: 5.85, h: 3.0, rectRadius: 0.1, fill: { color: C.panel }, shadow: shadow() });
  s.addText("docker-compose.yml  (base)", { x: 0.95, y: 1.98, w: 5.4, h: 0.4, margin:0, fontFace: MONO, fontSize: 14, bold: true, color: C.be });
  s.addText(["• api + front", "• topes de recursos (mem_limit, cpus)", "• apunta a infra vía host.docker.internal"].map(t=>({text:t,options:{breakLine:true,paraSpaceAfter:7}})),
    { x: 0.95, y: 2.55, w: 5.4, h: 2.1, margin:0, fontFace: FB, fontSize: 13, color: C.text });

  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 6.78, y: 1.8, w: 5.85, h: 3.0, rectRadius: 0.1, fill: { color: C.panel2 }, shadow: shadow() });
  s.addText("+ docker-compose.server.yml  (overlay)", { x: 7.03, y: 1.98, w: 5.4, h: 0.4, margin:0, fontFace: MONO, fontSize: 13, bold: true, color: C.inf });
  s.addText(["• agrega postgres/redis/minio de PROD", "• aislados del stack de testing del equipo", "• api/front pasan a la red Docker interna", "• minio_setup crea buckets solo"].map(t=>({text:t,options:{breakLine:true,paraSpaceAfter:6}})),
    { x: 7.03, y: 2.55, w: 5.4, h: 2.1, margin:0, fontFace: FB, fontSize: 12.5, color: C.text });

  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.7, y: 5.0, w: 11.93, h: 1.35, rectRadius: 0.08, fill: { color: C.bg2 }, line: { color: C.inf, width: 1 } });
  s.addText("docker compose -f docker-compose.yml -f docker-compose.server.yml --env-file .env.server up -d --build", { x: 0.95, y: 5.35, w: 11.5, h: 0.6, margin:0, fontFace: MONO, fontSize: 13, color: C.green, align:"center" });
  footer(s, "Docker / Deploy");
  s.addNotes("La gracia del overlay: un solo comando arma prod sin tocar el compose base que usan tus compañeros. Aislamiento total (red, volúmenes y nombres _prod_).");
}

/* ════════════════ 12. CONEXIÓN + RECURSOS ════════════════ */
{
  const s = base("Conexión al server y ahorro de recursos", "Bloque 4 · Docker / Deploy", C.inf);
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.7, y: 1.8, w: 11.93, h: 1.5, rectRadius: 0.08, fill: { color: C.panel }, shadow: shadow() });
  s.addText("CONEXIÓN — túnel SSH (tunnel.sh)", { x: 0.95, y: 1.95, w: 8, h: 0.3, margin:0, fontFace: FB, fontSize: 12, bold: true, color: C.inf, charSpacing: 1 });
  s.addText("ssh -N -L 5433:localhost:5433 -L 6379:localhost:6379 -L 9000:localhost:9000 -p 2222 sorias@capa8.servidin.net.ar", { x: 0.95, y: 2.32, w: 11.4, h: 0.4, margin:0, fontFace: MONO, fontSize: 11.5, color: C.green });
  s.addText("Reenvía Postgres/Redis/MinIO del server a mi máquina → trabajo local contra la infra real, sin levantarla.", { x: 0.95, y: 2.78, w: 11.4, h: 0.4, margin:0, fontFace: FB, fontSize: 12, italic: true, color: C.muted });

  s.addText("OPTIMIZACIÓN DE RECURSOS", { x: 0.7, y: 3.55, w: 8, h: 0.3, margin:0, fontFace: FB, fontSize: 12, bold: true, color: C.be, charSpacing: 1 });
  const rows = [
    [{text:"Ajuste",options:{bold:true,color:"0E1430"}},{text:"Valor",options:{bold:true,color:"0E1430"}},{text:"Por qué",options:{bold:true,color:"0E1430"}}],
    ["API mem_limit / cpus", "1 GB · 1.5", "que la JVM no ahogue la máquina"],
    ["JVM heap", "MaxRAMPercentage=70 · SerialGC", "respeta el límite del contenedor"],
    ["Redis maxmemory", "256 MB · volatile-lru", "solo evicta claves con TTL (no sesión)"],
    ["Logging", "INFO por defecto", "menos CPU/IO en prod"],
  ];
  s.addTable(rows, { x: 0.7, y: 3.9, w: 11.93, colW: [3.4, 3.6, 4.93], border: { pt: 0.5, color: C.line }, fill: { color: C.panel }, color: C.text, fontFace: FB, fontSize: 12, valign: "middle", rowH: [0.42,0.5,0.5,0.5,0.5] });
  footer(s, "Docker / Deploy");
  s.addNotes("Contá el túnel: las 3 -L mapean los puertos del server a tu localhost. Después la tabla de tuning: cada decisión tiene un porqué medible (RAM/CPU).");
}

/* ════════════════ 13. GATEWAY + OBSERVABILIDAD ════════════════ */
moduleSlide({
  kicker: "Bloque 4 · Docker / Deploy", kColor: C.inf, title: "Gateway HTTPS y Observabilidad",
  problem: "Faltaba un punto de entrada público seguro y poder VER qué pasa en producción (CPU, RAM, usuarios, errores).",
  how: [
    "nginx es el único puerto público: termina TLS y proxea a api:8080 y minio:9000.",
    "WebSocket sube a wss:// en prod; charset utf-8 (fix del emoji moneda).",
    "Modelos/cartas se sirven desde MinIO vía /minio/* (no del build).",
    "Prometheus scrapea métricas; Grafana grafica con cAdvisor + exporters.",
    "Drift de Flyway en prod resuelto con OUT_OF_ORDER tras backup.",
  ],
  why: "Un solo punto de entrada = menos superficie de ataque y certificados en un solo lugar. La observabilidad me deja detectar OOM/picos antes de que el usuario se queje.",
  gif: "Dashboard de Grafana con gráficos moviéndose (idea: monitoreo en vivo)",
  pattern: "Reverse proxy / API Gateway (nginx) · Sidecar (exporters) · Infra as Code",
  where: [
    { k: "IN", p: "docker-compose.server.yml" },
    { k: "IN", p: "FE/nginx.server.conf" },
    { k: "IN", p: "infra/monitoring/prometheus.yml" },
    { k: "IN", p: "infra/monitoring/grafana/…" },
  ],
  notes: "Si tenés acceso, mostrá el Grafana real (capa8). Contá el caso del drift de Flyway: migraciones salteadas, backup, OUT_OF_ORDER. Es un problema de prod real bien resuelto.",
});

/* ════════════════ OBSERVABILIDAD — 3 PILARES ════════════════ */
{
  const s = base("Observabilidad: los 3 pilares", "Bloque 4 · Docker / Deploy", C.inf);
  s.addText("Métricas dicen QUÉ pasa · Trazas, DÓNDE y POR QUÉ · Logs, el DETALLE.", { x: 0.7, y: 1.5, w: 11.93, h: 0.35, margin: 0, fontFace: FB, fontSize: 13, italic: true, color: C.muted });
  const pil = [
    { x: 0.7, col: C.be, head: "1 · MÉTRICAS", state: "RESUELTO", sc: C.green, lines: [
      "Micrometer → Prometheus", "(/actuator/prometheus)", "",
      "Latencia p95/p99 + buckets SLO", "5 dashboards en Grafana", "", "¿el sistema aguanta y se usa?" ] },
    { x: 4.92, col: C.inf, head: "2 · TRAZAS", state: "NUEVO ✓", sc: C.green, lines: [
      "Micrometer Tracing → OTLP/HTTP", "→ Tempo (:4318)", "",
      "sampling 100% (configurable)", "datasource Tempo en Grafana", "", "sigo 1 request punta a punta" ] },
    { x: 9.14, col: C.purple, head: "3 · LOGS", state: "PARCIAL", sc: C.red, lines: [
      "Logs a stdout (docker logs)", "nivel INFO en prod", "",
      "correlacionables por traceId", "", "Próximo paso: centralizar", "con Loki + Promtail" ] },
  ];
  pil.forEach(({ x, col, head, state, sc, lines }) => {
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.95, w: 3.95, h: 4.6, rectRadius: 0.08, fill: { color: C.panel }, shadow: shadow() });
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x + 0.22, y: 2.17, w: 3.51, h: 0.55, rectRadius: 0.06, fill: { color: col } });
    s.addText(head, { x: x + 0.22, y: 2.17, w: 3.51, h: 0.55, align: "center", valign: "middle", margin: 0, fontFace: FB, fontSize: 14, bold: true, color: "0E1430" });
    s.addText(state, { x: x + 0.22, y: 2.85, w: 3.51, h: 0.3, align: "center", margin: 0, fontFace: FB, fontSize: 11, bold: true, color: sc, charSpacing: 1 });
    s.addText(lines.map((t, i) => ({ text: t, options: { breakLine: true, paraSpaceAfter: 5, italic: i === lines.length - 1, color: i === lines.length - 1 ? C.muted : C.text } })),
      { x: x + 0.3, y: 3.25, w: 3.4, h: 3.2, margin: 0, fontFace: FB, fontSize: 12, color: C.text });
  });
  s.addText("Los 3 los veo desde un solo Grafana: de un pico de latencia salto a la traza exacta que lo causó.", { x: 0.7, y: 6.7, w: 11.93, h: 0.3, margin: 0, fontFace: FB, fontSize: 11.5, italic: true, color: C.be });
  footer(s, "Docker / Deploy");
  s.addNotes("Pilar por pilar. Sé honesto: métricas y trazas full; logs a stdout (Loki sería el próximo paso). La frase final es el valor real: correlacionar métrica→traza para encontrar la causa.");
}

/* ════════════════ OBSERVABILIDAD — ORGANIZACIÓN ════════════════ */
{
  const s = base("Cómo lo organicé: 5 dashboards + Tempo", "Bloque 4 · Docker / Deploy", C.inf);
  // flujo trazas
  s.addText("Flujo de trazas:  Spring (Micrometer)  →  OTLP/HTTP :4318  →  Tempo (:3200)  →  Grafana", { x: 0.7, y: 1.5, w: 11.93, h: 0.35, margin: 0, fontFace: MONO, fontSize: 11.5, color: C.green });

  // dashboards (5 cards)
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.7, y: 1.95, w: 11.93, h: 2.5, rectRadius: 0.08, fill: { color: C.panel }, shadow: shadow() });
  s.addText("LOS 5 DASHBOARDS (provisionados como código en Grafana)", { x: 0.92, y: 2.07, w: 10, h: 0.3, margin: 0, fontFace: FB, fontSize: 12, bold: true, color: C.inf, charSpacing: 1 });
  const dash = [
    ["Sistema", "JVM, latencia HTTP p95/p99, errores"],
    ["Contenedores", "CPU y RAM por contenedor (cAdvisor)"],
    ["PostgreSQL", "conexiones, queries, throughput"],
    ["Redis", "memoria (%), hits/misses, claves"],
    ["Negocio", "online, ingresos, packs, partidas"],
  ];
  let dx = 0.92;
  dash.forEach(([t, d]) => {
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: dx, y: 2.45, w: 2.22, h: 1.85, rectRadius: 0.06, fill: { color: C.bg2 } });
    s.addText(t, { x: dx + 0.1, y: 2.58, w: 2.02, h: 0.5, margin: 0, fontFace: FB, fontSize: 13, bold: true, color: C.be });
    s.addText(d, { x: dx + 0.1, y: 3.1, w: 2.02, h: 1.1, margin: 0, fontFace: FB, fontSize: 10.5, color: C.text });
    dx += 2.32;
  });

  // tipo de visual
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.7, y: 4.6, w: 11.93, h: 1.95, rectRadius: 0.08, fill: { color: C.panel2 }, shadow: shadow() });
  s.addText("QUÉ VISUAL USO SEGÚN EL DATO", { x: 0.92, y: 4.72, w: 8, h: 0.3, margin: 0, fontFace: FB, fontSize: 12, bold: true, color: C.green, charSpacing: 1 });
  const viz = [
    ["Stat", "un número acumulado", "registrados · ingresos · online ahora"],
    ["Time series", "cómo evoluciona", "CPU/RAM · partidas/hora · latencia"],
    ["Gauge", "% de un máximo", "memoria Redis sobre 256 MB"],
    ["Table", "un listado", "últimos pagos · top jugadores"],
  ];
  let vy = 5.08;
  viz.forEach(([t, q, ej]) => {
    s.addText(t, { x: 0.95, y: vy, w: 1.9, h: 0.3, margin: 0, fontFace: FB, fontSize: 12, bold: true, color: C.inf });
    s.addText(q, { x: 2.9, y: vy, w: 3.0, h: 0.3, margin: 0, fontFace: FB, fontSize: 11.5, color: C.text });
    s.addText(ej, { x: 6.0, y: vy, w: 6.5, h: 0.3, margin: 0, fontFace: FB, fontSize: 11, italic: true, color: C.muted });
    vy += 0.35;
  });
  footer(s, "Docker / Deploy");
  s.addNotes("Acá respondés 'dónde pongo cada tabla': 5 dashboards por dominio, provisionados como código. Y la regla de qué visual usar según el tipo de dato. Si tenés Grafana real, mostrá el dashboard de Negocio y una traza en Tempo.");
}

/* ════════════════ AUDIO ════════════════ */
moduleSlide({
  kicker: "Bloque 5 · Audio / UX", kColor: C.fe, title: "Audio: música y efectos del juego",
  problem: "El juego se sentía mudo; hacía falta música por pantalla y efectos (turno, apertura de pack) sin trabar la UI ni recargar audios.",
  how: [
    "AudioService centraliza música y SFX con dos cachés (musicCache / sfxCache).",
    "playMusic() hace fade-in/out entre pistas; cada audio se precarga una sola vez.",
    "playPackOpen() y demás SFX se disparan desde los componentes.",
    "Respeta SettingsService (volumen / silenciar) y reanuda tras el primer click (autoplay).",
    "Música por ruta (route-music.service) según la pantalla.",
  ],
  why: "Un único servicio (Singleton) con caché evita recrear elementos Audio y choques de pistas. El 'resume on interaction' sortea la política de autoplay de los navegadores.",
  gif: "Ecualizador / ondas de sonido animadas (idea: audio del juego)",
  pattern: "Singleton (servicio Angular) · Cache (Map de audios) · Observer (settings)",
  where: [
    { k: "FE", p: "shared/services/audio.service.ts" },
    { k: "FE", p: "shared/services/route-music.service.ts" },
    { k: "FE", p: "public/audio/*.m4a" },
    { k: "FE", p: "settings.service.ts (volumen)" },
  ],
  notes: "Es un módulo chico pero 100% tuyo. Destacá el detalle del autoplay (resume on interaction) y el fade entre pistas: muestran cuidado de UX.",
});

/* ════════════════ MUNDO 3D ════════════════ */
moduleSlide({
  kicker: "Bloque 6 · Extra (archivado)", kColor: C.fe, title: "Mundo 3D + modelos en MinIO",
  problem: "Quería un museo 3D navegable con los Pokémon Gen1; los modelos oficiales venían pesados y muchos sin textura.",
  how: [
    "Pipeline propio: unrar oficial → Blender headless → BAKE de material → gltf-transform (.glb).",
    "Render con Three.js en una ruta full-screen fuera del launcher.",
    "Modelos servidos desde MinIO; subida con scripts/upload-models.sh.",
    "Blocklist BROKEN_MODELS ocultó ~55 modelos con textura rota.",
    "Feature archivada al final (código muerto eliminado) por foco.",
  ],
  why: "Servir los .glb desde MinIO (y no del bundle) mantiene el front liviano y permite actualizar modelos sin rebuild. El pipeline automatizó un trabajo manual enorme.",
  gif: "Modelo 3D de un Pokémon rotando (idea: el museo 3D)",
  pattern: "Pipeline / ETL (extracción y transformación de assets) · Lazy loading",
  where: [
    { k: "FE", p: "world (Three.js, archivado)" },
    { k: "IN", p: "scripts/upload-models.sh" },
    { k: "IN", p: "MinIO bucket codemon-models" },
    { k: "FE", p: "exhibits.ts (BROKEN_MODELS)" },
  ],
  notes: "Es un extra. Aclará que está archivado a propósito. Si vas corto de tiempo, salteala. Lo valioso: el pipeline de assets y servir desde MinIO.",
});

/* ════════════════ 15. PATRONES (resumen) ════════════════ */
{
  const s = base("Patrones de diseño que apliqué", "Síntesis técnica");
  const rows = [
    [{text:"Patrón",options:{bold:true,color:"0E1430"}},{text:"Dónde (mi código)",options:{bold:true,color:"0E1430"}},{text:"Módulo",options:{bold:true,color:"0E1430"}}],
    ["Observer (GoF) ★", "WebSocketSessionListener / MetricsListener", "Presencia"],
    ["Chain of Responsibility", "JwtAuthenticationFilter", "Auth"],
    ["Strategy / callback", "OAuth2SuccessHandler", "Google login"],
    ["Adapter", "User→UserDetails · CustomOAuth2User", "Auth / Google"],
    ["Facade / Service", "EmailService", "Mails"],
    ["Gateway / Adapter", "MpPaymentController + nginx", "Pagos / Infra"],
    ["Repository (DAO)", "TrustedIpRepository, RefreshTokenRepo…", "Transversal"],
    ["State", "OpeningPhase del pack-opening-overlay", "Tienda"],
    ["Singleton · Cache", "AudioService (Map música/SFX)", "Audio"],
    ["Infra as Code · Sidecar", "compose + overlay · exporters", "Deploy"],
  ];
  s.addTable(rows, { x: 0.7, y: 1.75, w: 11.93, colW: [3.1, 5.7, 3.13], border: { pt: 0.5, color: C.line }, fill: { color: C.panel }, color: C.text, fontFace: FB, fontSize: 12, valign: "middle", rowH: [0.4,0.46,0.46,0.46,0.46,0.46,0.46,0.46,0.46,0.46,0.46] });
  s.addText("★ Mi Observer es el de presencia/métricas, NO el del motor de juego.", { x: 0.7, y: 6.95, w: 11, h: 0.3, margin: 0, fontFace: FB, fontSize: 11.5, italic: true, color: C.be });
  footer(s, "Patrones");
  s.addNotes("Tu slide de cierre técnico. Si te preguntan por patrones, vení acá y luego saltá a la slide de presencia para mostrar el Observer en código.");
}

/* ════════════════ 16. CIERRE ════════════════ */
{
  const s = pres.addSlide();
  s.background = { color: C.bg };
  pokeball(s, 11.2, 5.2, 3.4, true);
  s.addText("En números", { x: 0.9, y: 0.7, w: 8, h: 0.6, margin: 0, fontFace: FH, fontSize: 30, bold: true, color: C.text });
  const stats = [["421","archivos Java",C.be],["57","migraciones Flyway",C.inf],["6","bloques míos",C.red],["10","patrones",C.fe]];
  let x = 0.9;
  stats.forEach(([n,l,col])=>{
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.9, w: 2.85, h: 2.0, rectRadius: 0.1, fill: { color: C.panel }, shadow: shadow() });
    s.addText(n, { x, y: 2.05, w: 2.85, h: 1.1, align:"center", margin:0, fontFace: FH, fontSize: 52, bold: true, color: col });
    s.addText(l, { x: x+0.15, y: 3.25, w: 2.55, h: 0.5, align:"center", margin:0, fontFace: FB, fontSize: 13, color: C.muted });
    x += 3.05;
  });
  s.addText("Mi foco: acceso seguro, economía real, tiempo real y una puesta en producción liviana y monitoreada.", { x: 0.9, y: 4.45, w: 11.5, h: 0.6, margin:0, fontFace: FB, fontSize: 16, color: C.text });
  s.addText("¡Gracias!  ¿Preguntas?", { x: 0.9, y: 5.5, w: 9, h: 0.8, margin:0, fontFace: FH, fontSize: 34, bold: true, color: C.be });
  s.addText("Facundo Soria · facundo.cba2@gmail.com", { x: 0.9, y: 6.5, w: 10, h: 0.4, margin:0, fontFace: FB, fontSize: 14, color: C.muted });
  s.addNotes("Cierre 30s. Tené el IDE abierto en AuthService.java:192 y WebSocketSessionListener.java:26 por si piden código.");
}

pres.writeFile({ fileName: "Codemon_Aporte_Facundo.pptx" }).then(f => console.log("OK:", f));
