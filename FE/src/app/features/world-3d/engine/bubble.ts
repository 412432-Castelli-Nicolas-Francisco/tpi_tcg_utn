import { CanvasTexture, LinearFilter, Sprite, SpriteMaterial } from 'three';

/**
 * Globos/carteles del mundo 3D dibujados como sprites-billboard (siempre miran
 * a la cámara). Centraliza el "lenguaje visual" para que jugadores, jugadores
 * remotos y NPCs compartan el mismo estilo: una tarjeta sólida con borde marcado
 * en color y una pequeña punta que la ancla a quien habla (se siente físico, no
 * un texto flotando suelto).
 *
 * Antes cada manager dibujaba su propio globo semitransparente; acá vive una
 * sola implementación.
 */

export interface BubbleHandle {
  sprite: Sprite;
  dispose(): void;
}

interface BubbleOptions {
  /** Color de acento del borde (hex '#rrggbb'). */
  color: string;
  /** Punta inferior que ancla la tarjeta a la cabeza del personaje. */
  tail?: boolean;
  /** Ancho máximo de línea en px de canvas antes de cortar palabra. */
  maxWidth?: number;
  /** Altura de la tarjeta en unidades de mundo (la 1ª línea). Escala con texto. */
  worldScale?: number;
}

/** Parte un texto en líneas que no superen `maxWidth` (en px del contexto dado). */
function wrapLines(c: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const probe = line ? `${line} ${w}` : w;
    if (c.measureText(probe).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = probe;
    }
  }
  if (line) lines.push(line);
  // Tope de seguridad: nunca más de 5 líneas (corta con elipsis).
  if (lines.length > 5) {
    lines.length = 5;
    lines[4] = lines[4].replace(/.{0,3}$/, '…');
  }
  return lines;
}

/** Dibuja un rectángulo redondeado en el contexto (sin pintar). */
function roundRectPath(
  c: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, r: number,
): void {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

/**
 * Tarjeta de diálogo: fondo oscuro sólido + borde grueso en color + punta
 * inferior. Soporta varias líneas (word-wrap). Usado para chat y mensajes de NPC.
 */
export function makeSpeechBubble(text: string, opts: BubbleOptions): BubbleHandle {
  const font = 44;
  const lineH = font + 14;
  const padX = 34;
  const padY = 26;
  const radius = 26;
  const maxWidth = opts.maxWidth ?? 460;
  const tailH = opts.tail === false ? 0 : 26;

  // Medir y envolver el texto.
  const tmp = document.createElement('canvas').getContext('2d')!;
  tmp.font = `bold ${font}px system-ui, sans-serif`;
  const lines = wrapLines(tmp, text, maxWidth);
  const textW = Math.min(maxWidth, Math.max(...lines.map((l) => tmp.measureText(l).width)));

  const cardW = Math.ceil(textW + padX * 2);
  const cardH = Math.ceil(lines.length * lineH + padY * 2);
  const cv = document.createElement('canvas');
  cv.width = cardW;
  cv.height = cardH + tailH;

  const c = cv.getContext('2d')!;
  c.font = `bold ${font}px system-ui, sans-serif`;
  c.textBaseline = 'middle';
  c.lineJoin = 'round';

  // Sombra exterior para que despegue del fondo del mundo.
  c.shadowColor = 'rgba(0,0,0,0.45)';
  c.shadowBlur = 12;
  c.shadowOffsetY = 6;

  // Cuerpo de la tarjeta (oscuro casi opaco → el texto resalta y se ve "sólido").
  roundRectPath(c, 4, 4, cardW - 8, cardH - 8, radius);
  c.fillStyle = 'rgba(26,22,16,0.94)';
  c.fill();

  // Punta inferior centrada, del mismo relleno.
  if (tailH > 0) {
    c.beginPath();
    c.moveTo(cardW / 2 - 16, cardH - 6);
    c.lineTo(cardW / 2 + 16, cardH - 6);
    c.lineTo(cardW / 2, cardH + tailH - 4);
    c.closePath();
    c.fill();
  }

  // Borde de color marcado (sin sombra para que quede nítido).
  c.shadowColor = 'transparent';
  c.shadowBlur = 0;
  c.shadowOffsetY = 0;
  c.strokeStyle = opts.color;
  c.lineWidth = 6;
  roundRectPath(c, 4, 4, cardW - 8, cardH - 8, radius);
  c.stroke();
  if (tailH > 0) {
    c.beginPath();
    c.moveTo(cardW / 2 - 16, cardH - 6);
    c.lineTo(cardW / 2, cardH + tailH - 4);
    c.lineTo(cardW / 2 + 16, cardH - 6);
    c.lineWidth = 6;
    c.stroke();
  }

  // Texto blanco centrado, una línea por renglón.
  c.fillStyle = '#ffffff';
  c.textAlign = 'center';
  const x0 = cardW / 2;
  const y0 = padY + lineH / 2;
  lines.forEach((l, i) => c.fillText(l, x0, y0 + i * lineH));

  const tex = new CanvasTexture(cv);
  tex.minFilter = LinearFilter;
  const mat = new SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new Sprite(mat);
  // Escala: alto de tarjeta proporcional a la cantidad de líneas.
  const unit = (opts.worldScale ?? 1.15) / (font + padY); // unidades de mundo por px
  sprite.scale.set(cv.width * unit, cv.height * unit, 1);
  sprite.renderOrder = 1000;

  return {
    sprite,
    dispose() {
      tex.dispose();
      mat.dispose();
    },
  };
}

/**
 * Pastilla pequeña con nombre, para flotar sobre la cabeza (siempre visible).
 * Fondo sólido + borde de color, mismo lenguaje que el globo pero compacto.
 */
export function makeNameTag(text: string, color: string): BubbleHandle {
  const font = 50;
  const padX = 30;
  const padY = 16;
  const tmp = document.createElement('canvas').getContext('2d')!;
  tmp.font = `bold ${font}px system-ui, sans-serif`;
  const tw = tmp.measureText(text).width;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(tw + padX * 2);
  cv.height = font + padY * 2;

  const c = cv.getContext('2d')!;
  c.font = `bold ${font}px system-ui, sans-serif`;
  c.textBaseline = 'middle';
  const r = cv.height / 2;
  roundRectPath(c, 3, 3, cv.width - 6, cv.height - 6, r);
  c.fillStyle = 'rgba(26,22,16,0.9)';
  c.fill();
  c.strokeStyle = color;
  c.lineWidth = 5;
  c.stroke();
  c.fillStyle = '#ffffff';
  c.textAlign = 'center';
  c.fillText(text, cv.width / 2, cv.height / 2 + 2);

  const tex = new CanvasTexture(cv);
  tex.minFilter = LinearFilter;
  const mat = new SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new Sprite(mat);
  const h = 0.95;
  sprite.scale.set(h * (cv.width / cv.height), h, 1);
  sprite.renderOrder = 999;

  return {
    sprite,
    dispose() {
      tex.dispose();
      mat.dispose();
    },
  };
}
