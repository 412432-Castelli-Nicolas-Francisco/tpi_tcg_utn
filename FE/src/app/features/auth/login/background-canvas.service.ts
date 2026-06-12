import { Injectable } from '@angular/core';

type RGB = [number, number, number];

const TYPE_COLORS: RGB[] = [
  [201, 162, 39],  // gold
  [244, 63, 94],   // fire
  [14, 165, 233],  // water
  [124, 58, 237],  // psychic
  [16, 185, 129],  // grass
  [234, 179, 8],   // lightning
  [251, 146, 60],  // fighting/orange
  [99, 102, 241],  // dragon/indigo
];

function randColor(): RGB {
  return TYPE_COLORS[Math.floor(Math.random() * TYPE_COLORS.length)];
}

// ── Pokémon silhouette draw functions ────────────────────────────────────────
type ShapeFn = (ctx: CanvasRenderingContext2D, s: number) => void;

const SHAPES: ShapeFn[] = [
  // Pikachu
  (ctx, s) => {
    ctx.scale(s, s);
    ctx.beginPath(); ctx.ellipse(0, 8, 12, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-8, -4); ctx.lineTo(-14, -18); ctx.lineTo(-2, -8); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(8, -4); ctx.lineTo(14, -18); ctx.lineTo(2, -8); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -4, 10, 10, 0, 0, Math.PI * 2); ctx.fill();
  },
  // Gengar
  (ctx, s) => {
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.moveTo(0, -16); ctx.bezierCurveTo(10, -16, 18, -8, 18, 0);
    ctx.bezierCurveTo(18, 8, 12, 14, 6, 14);
    ctx.lineTo(10, 20); ctx.lineTo(3, 14); ctx.lineTo(0, 20); ctx.lineTo(-3, 14); ctx.lineTo(-10, 20); ctx.lineTo(-6, 14);
    ctx.bezierCurveTo(-12, 14, -18, 8, -18, 0); ctx.bezierCurveTo(-18, -8, -10, -16, 0, -16); ctx.closePath(); ctx.fill();
  },
  // Eevee
  (ctx, s) => {
    ctx.scale(s, s);
    ctx.beginPath(); ctx.ellipse(18, -2, 10, 7, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, 6, 11, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -6, 9, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-5, -12); ctx.lineTo(-10, -22); ctx.lineTo(0, -14); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(5, -12); ctx.lineTo(10, -22); ctx.lineTo(0, -14); ctx.closePath(); ctx.fill();
  },
  // Snorlax
  (ctx, s) => {
    ctx.scale(s, s);
    ctx.beginPath(); ctx.ellipse(0, 6, 18, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -12, 11, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-10, -20, 4, 5, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(10, -20, 4, 5, 0.3, 0, Math.PI * 2); ctx.fill();
  },
  // Pokeball
  (ctx, s) => {
    ctx.scale(s, s);
    ctx.lineWidth = 2; ctx.strokeStyle = ctx.fillStyle;
    ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(16, 0); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.stroke();
  },
  // Ditto
  (ctx, s) => {
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.moveTo(0, -14); ctx.bezierCurveTo(8, -14, 16, -6, 14, 4);
    ctx.bezierCurveTo(12, 12, 6, 16, 0, 16);
    ctx.bezierCurveTo(-6, 16, -14, 10, -14, 2); ctx.bezierCurveTo(-14, -8, -8, -14, 0, -14); ctx.closePath(); ctx.fill();
  },
  // Charizard
  (ctx, s) => {
    ctx.scale(s, s);
    ctx.beginPath(); ctx.ellipse(0, 4, 10, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -12, 8, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-6, 0); ctx.bezierCurveTo(-22, -6, -26, -16, -18, -20); ctx.bezierCurveTo(-14, -22, -8, -14, -6, -6); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(6, 0); ctx.bezierCurveTo(22, -6, 26, -16, 18, -20); ctx.bezierCurveTo(14, -22, 8, -14, 6, -6); ctx.closePath(); ctx.fill();
  },
  // Lucario
  (ctx, s) => {
    ctx.scale(s, s);
    ctx.beginPath(); ctx.ellipse(0, 2, 8, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -12, 7, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-4, -17); ctx.lineTo(-8, -26); ctx.lineTo(-1, -18); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(4, -17); ctx.lineTo(8, -26); ctx.lineTo(1, -18); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(0, -6); ctx.lineTo(4, 0); ctx.closePath(); ctx.fill();
  },
];

interface Particle {
  x: number; y: number; vx: number; vy: number;
  r: number; color: RGB; alpha: number;
  life: number; maxLife: number;
  twinkle: number; twinkleSpeed: number;
  trail: boolean; trailLen: number;
  history: { x: number; y: number }[];
}

interface Silhouette {
  x: number; y: number; vx: number; vy: number;
  scale: number; rotation: number; rotSpeed: number;
  shape: number; color: RGB; alpha: number;
  pulse: number; pulseSpeed: number;
}

interface Card {
  x: number; y: number; vx: number; vy: number;
  w: number; h: number; rot: number; rotSpeed: number;
  color: RGB; alpha: number;
  pulse: number; pulseSpeed: number;
  holoOffset: number;
}

interface Orb {
  x: number; y: number; vx: number; vy: number;
  r: number; color: RGB; alpha: number;
  pulse: number; pulseSpeed: number;
}

interface Beam {
  x1: number; y1: number; x2: number; y2: number;
  vx1: number; vy1: number; vx2: number; vy2: number;
  color: RGB; alpha: number;
  pulse: number; pulseSpeed: number;
  life: number; maxLife: number;
}

interface Star {
  x: number; y: number; vx: number; vy: number;
  len: number; color: RGB; alpha: number;
  life: number; maxLife: number; delay: number;
}

interface StarField {
  x: number; y: number; r: number; alpha: number;
  twinkle: number; twinkleSpeed: number; color: RGB;
}

@Injectable({ providedIn: 'root' })
export class BackgroundCanvasService {
  private canvas!: HTMLCanvasElement;
  private ctx!: CanvasRenderingContext2D;
  private rafId = 0;
  private frame = 0;
  private resizeHandler!: () => void;
  private visibilityHandler?: () => void;
  /** Fondo decorativo: 30fps es imperceptible y ahorra ~50% de CPU/GPU. */
  private readonly frameIntervalMs = 1000 / 30;
  private lastFrameTime = 0;
  private reducedMotion = false;
  /** Factor 0.4–1 según núcleos de CPU: menos partículas en equipos modestos. */
  private quality = 1;

  private particles: Particle[] = [];
  private silhouettes: Silhouette[] = [];
  private cards: Card[] = [];
  private orbs: Orb[] = [];
  private beams: Beam[] = [];
  private stars: Star[] = [];
  private starField: StarField[] = [];

  init(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    this.ctx = ctx;

    this.reducedMotion =
      typeof matchMedia === 'function' &&
      matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.quality = this.computeQuality();
    this.resize();
    this.resizeHandler = () => this.resize();
    window.addEventListener('resize', this.resizeHandler);

    this.initEntities();

    if (this.reducedMotion) {
      this.draw(); // un frame estático
      return;
    }

    this.visibilityHandler = () => {
      if (document.hidden) {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      } else if (!this.rafId) {
        this.lastFrameTime = 0;
        this.loop();
      }
    };
    document.addEventListener('visibilitychange', this.visibilityHandler);
    this.loop();
  }

  onResize(): void {
    this.resize();
  }

  destroy(): void {
    cancelAnimationFrame(this.rafId);
    this.rafId = 0;
    window.removeEventListener('resize', this.resizeHandler);
    if (this.visibilityHandler) {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = undefined;
    }
  }

  /** Factor para entidades CARAS (gradiente por frame). Ver launcher-canvas. */
  private computeQuality(): number {
    const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
    if (cores <= 4) return 0.7;
    if (cores <= 8) return 0.85;
    return 1;
  }

  /** Entidades caras (orbes/beams/cards/siluetas/glow). */
  private fx(base: number): number {
    return Math.max(1, Math.round(base * this.quality));
  }

  /** Partículas/estrellas baratas: piso alto, casi sin recorte. */
  private cheap(base: number): number {
    return Math.max(1, Math.round(base * Math.max(0.9, this.quality)));
  }

  private resize(): void {
    if (!this.canvas) return;
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  private get W(): number { return this.canvas?.width ?? window.innerWidth; }
  private get H(): number { return this.canvas?.height ?? window.innerHeight; }

  private initEntities(): void {
    this.particles = Array.from({ length: this.cheap(170) }, () => this.createParticle(true));
    this.silhouettes = Array.from({ length: this.fx(16) }, () => this.createSilhouette(true));
    this.cards = Array.from({ length: this.fx(14) }, () => this.createCard(true));
    this.orbs = Array.from({ length: this.fx(14) }, () => this.createOrb(true));
    this.beams = Array.from({ length: this.fx(6) }, () => this.createBeam());
    this.stars = Array.from({ length: this.fx(5) }, () => this.createStar(true));
    this.starField = Array.from({ length: this.cheap(110) }, () => ({
      x: Math.random() * this.W,
      y: Math.random() * this.H,
      r: Math.random() * 1.2 + 0.2,
      alpha: Math.random() * 0.3 + 0.05,
      twinkle: Math.random() * Math.PI * 2,
      twinkleSpeed: Math.random() * 0.02 + 0.005,
      color: randColor(),
    }));
  }

  private createParticle(initial: boolean): Particle {
    return {
      x: Math.random() * this.W,
      y: initial ? Math.random() * this.H : this.H + 10,
      vx: (Math.random() - 0.5) * 0.5,
      vy: -Math.random() * 0.8 - 0.1,
      r: Math.random() * 3 + 0.5,
      color: randColor(),
      alpha: Math.random() * 0.5 + 0.15,
      life: initial ? Math.random() : 0,
      maxLife: Math.random() * 0.5 + 0.5,
      twinkle: Math.random() * Math.PI * 2,
      twinkleSpeed: Math.random() * 0.05 + 0.01,
      trail: Math.random() > 0.7,
      trailLen: Math.floor(Math.random() * 8 + 4),
      history: [],
    };
  }

  private createSilhouette(initial: boolean): Silhouette {
    const side = Math.random() > 0.5;
    return {
      x: initial ? Math.random() * this.W : (side ? -80 : this.W + 80),
      y: initial ? Math.random() * this.H : Math.random() * this.H,
      vx: initial ? (Math.random() - 0.5) * 0.18 : (side ? 1 : -1) * (Math.random() * 0.2 + 0.05),
      vy: (Math.random() - 0.5) * 0.12,
      scale: Math.random() * 1.6 + 0.5,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.004,
      shape: Math.floor(Math.random() * SHAPES.length),
      color: randColor(),
      alpha: Math.random() * 0.18 + 0.05,
      pulse: Math.random() * Math.PI * 2,
      pulseSpeed: Math.random() * 0.02 + 0.008,
    };
  }

  private createCard(initial: boolean): Card {
    const side = Math.random() > 0.5;
    const w = Math.random() * 40 + 28;
    return {
      x: initial ? Math.random() * this.W : (side ? -w : this.W + w),
      y: initial ? Math.random() * this.H : Math.random() * this.H,
      vx: initial ? (Math.random() - 0.5) * 0.2 : (side ? 1 : -1) * (Math.random() * 0.3 + 0.05),
      vy: (Math.random() - 0.5) * 0.15,
      w, h: w * 1.4,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.004,
      color: randColor(),
      alpha: Math.random() * 0.15 + 0.04,
      pulse: Math.random() * Math.PI * 2,
      pulseSpeed: Math.random() * 0.015 + 0.005,
      holoOffset: Math.random() * Math.PI * 2,
    };
  }

  private createOrb(initial: boolean): Orb {
    return {
      x: initial ? Math.random() * this.W : (Math.random() > 0.5 ? -40 : this.W + 40),
      y: initial ? Math.random() * this.H : Math.random() * this.H,
      vx: (Math.random() - 0.5) * 0.3,
      vy: (Math.random() - 0.5) * 0.3,
      r: Math.random() * 28 + 10,
      color: randColor(),
      alpha: Math.random() * 0.1 + 0.03,
      pulse: Math.random() * Math.PI * 2,
      pulseSpeed: Math.random() * 0.018 + 0.005,
    };
  }

  private createBeam(): Beam {
    return {
      x1: Math.random() * this.W, y1: Math.random() * this.H,
      x2: Math.random() * this.W, y2: Math.random() * this.H,
      vx1: (Math.random() - 0.5) * 0.4, vy1: (Math.random() - 0.5) * 0.4,
      vx2: (Math.random() - 0.5) * 0.4, vy2: (Math.random() - 0.5) * 0.4,
      color: randColor(),
      alpha: Math.random() * 0.08 + 0.02,
      pulse: Math.random() * Math.PI * 2,
      pulseSpeed: Math.random() * 0.03 + 0.01,
      life: Math.random(),
      maxLife: Math.random() * 0.6 + 0.4,
    };
  }

  private createStar(initial: boolean): Star {
    return {
      x: initial ? Math.random() * this.W : -20,
      y: initial ? Math.random() * this.H * 0.5 : Math.random() * this.H * 0.4,
      vx: Math.random() * 4 + 2,
      vy: Math.random() * 1.5 + 0.5,
      len: Math.random() * 60 + 40,
      color: randColor(),
      alpha: 0,
      life: initial ? Math.random() : 0,
      maxLife: Math.random() * 0.3 + 0.1,
      delay: initial ? Math.random() * 1 : Math.random() * 0.8 + 0.2,
    };
  }

  private loop(now = 0): void {
    this.rafId = requestAnimationFrame((t) => this.loop(t));
    // Throttle a ~30fps: saltea frames si todavía no pasó el intervalo.
    if (now && now - this.lastFrameTime < this.frameIntervalMs) {
      return;
    }
    this.lastFrameTime = now;
    this.draw();
  }

  private draw(): void {
    this.frame++;
    const ctx = this.ctx;
    const W = this.W, H = this.H;
    ctx.clearRect(0, 0, W, H);

    // ── Star field ──
    for (const s of this.starField) {
      s.twinkle += s.twinkleSpeed;
      const a = s.alpha * (0.5 + 0.5 * Math.sin(s.twinkle));
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${s.color[0]},${s.color[1]},${s.color[2]},${a})`;
      ctx.fill();
    }

    // ── Energy beams ──
    for (let i = 0; i < this.beams.length; i++) {
      const b = this.beams[i];
      b.life += 0.004; b.pulse += b.pulseSpeed;
      b.x1 += b.vx1; b.y1 += b.vy1; b.x2 += b.vx2; b.y2 += b.vy2;
      if (b.x1 < 0 || b.x1 > W) b.vx1 *= -1;
      if (b.y1 < 0 || b.y1 > H) b.vy1 *= -1;
      if (b.x2 < 0 || b.x2 > W) b.vx2 *= -1;
      if (b.y2 < 0 || b.y2 > H) b.vy2 *= -1;
      if (b.life > b.maxLife) { this.beams[i] = this.createBeam(); continue; }
      const lr = b.life / b.maxLife;
      const fade = lr < 0.15 ? lr / 0.15 : lr > 0.75 ? (1 - lr) / 0.25 : 1;
      const pa = b.alpha * fade * (0.6 + 0.4 * Math.sin(b.pulse));
      const grad = ctx.createLinearGradient(b.x1, b.y1, b.x2, b.y2);
      grad.addColorStop(0, `rgba(${b.color[0]},${b.color[1]},${b.color[2]},0)`);
      grad.addColorStop(0.4, `rgba(${b.color[0]},${b.color[1]},${b.color[2]},${pa})`);
      grad.addColorStop(0.6, `rgba(${b.color[0]},${b.color[1]},${b.color[2]},${pa})`);
      grad.addColorStop(1, `rgba(${b.color[0]},${b.color[1]},${b.color[2]},0)`);
      ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2);
      ctx.strokeStyle = grad; ctx.lineWidth = 1.5; ctx.stroke();
    }

    // ── Energy orbs ──
    for (let i = 0; i < this.orbs.length; i++) {
      const o = this.orbs[i];
      o.pulse += o.pulseSpeed; o.x += o.vx; o.y += o.vy;
      if (o.x < -80 || o.x > W + 80 || o.y < -80 || o.y > H + 80) { this.orbs[i] = this.createOrb(false); continue; }
      const pa = o.alpha * (0.7 + 0.3 * Math.sin(o.pulse));
      const grad = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r);
      grad.addColorStop(0, `rgba(${o.color[0]},${o.color[1]},${o.color[2]},${pa * 2})`);
      grad.addColorStop(0.4, `rgba(${o.color[0]},${o.color[1]},${o.color[2]},${pa})`);
      grad.addColorStop(1, `rgba(${o.color[0]},${o.color[1]},${o.color[2]},0)`);
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2); ctx.fill();
    }

    // ── TCG Cards ──
    for (let i = 0; i < this.cards.length; i++) {
      const c = this.cards[i];
      c.pulse += c.pulseSpeed; c.rot += c.rotSpeed; c.x += c.vx; c.y += c.vy;
      if (c.x < -100 || c.x > W + 100 || c.y < -100 || c.y > H + 100) { this.cards[i] = this.createCard(false); continue; }
      const pa = c.alpha * (0.8 + 0.2 * Math.sin(c.pulse));
      ctx.save();
      ctx.globalAlpha = pa;
      ctx.translate(c.x, c.y); ctx.rotate(c.rot);
      const hw = c.w / 2, hh = c.h / 2;
      ctx.beginPath();
      ctx.roundRect(-hw, -hh, c.w, c.h, 3);
      ctx.fillStyle = `rgba(${c.color[0]},${c.color[1]},${c.color[2]},0.06)`; ctx.fill();
      ctx.strokeStyle = `rgba(${c.color[0]},${c.color[1]},${c.color[2]},0.4)`;
      ctx.lineWidth = 0.8; ctx.stroke();
      ctx.strokeStyle = `rgba(${c.color[0]},${c.color[1]},${c.color[2]},0.15)`;
      ctx.lineWidth = 0.5;
      ctx.beginPath(); ctx.roundRect(-hw + 3, -hh + 3, c.w - 6, c.h - 6, 2); ctx.stroke();
      const shimX = -hw + ((this.frame * 0.5 + c.holoOffset * 50) % (c.w + 20)) - 10;
      const shimGrad = ctx.createLinearGradient(shimX, -hh, shimX + 8, hh);
      shimGrad.addColorStop(0, 'rgba(255,255,255,0)');
      shimGrad.addColorStop(0.5, `rgba(${c.color[0]},${c.color[1]},${c.color[2]},0.3)`);
      shimGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = shimGrad; ctx.fillRect(-hw, -hh, c.w, c.h);
      ctx.restore();
    }

    // ── Pokémon silhouettes ──
    for (let i = 0; i < this.silhouettes.length; i++) {
      const s = this.silhouettes[i];
      s.pulse += s.pulseSpeed; s.rotation += s.rotSpeed; s.x += s.vx; s.y += s.vy;
      if (s.x < -150 || s.x > W + 150 || s.y < -150 || s.y > H + 150) { this.silhouettes[i] = this.createSilhouette(false); continue; }
      const pa = s.alpha * (0.8 + 0.2 * Math.sin(s.pulse));
      const gr = 50 * s.scale;
      const glowGrad = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, gr);
      glowGrad.addColorStop(0, `rgba(${s.color[0]},${s.color[1]},${s.color[2]},${pa * 0.4})`);
      glowGrad.addColorStop(1, `rgba(${s.color[0]},${s.color[1]},${s.color[2]},0)`);
      ctx.fillStyle = glowGrad;
      ctx.beginPath(); ctx.arc(s.x, s.y, gr, 0, Math.PI * 2); ctx.fill();
      ctx.save();
      ctx.globalAlpha = pa;
      ctx.translate(s.x, s.y); ctx.rotate(s.rotation);
      ctx.fillStyle = `rgb(${s.color[0]},${s.color[1]},${s.color[2]})`;
      ctx.strokeStyle = `rgb(${s.color[0]},${s.color[1]},${s.color[2]})`;
      ctx.save();
      SHAPES[s.shape](ctx, s.scale);
      ctx.restore();
      ctx.restore();
    }

    // ── Shooting stars ──
    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i];
      if (s.delay > 0) { s.delay -= 0.008; continue; }
      s.life += 0.012; s.x += s.vx; s.y += s.vy;
      if (s.life > s.maxLife || s.x > W + 40) { this.stars[i] = this.createStar(false); continue; }
      const lr = s.life / s.maxLife;
      const a = lr < 0.2 ? lr / 0.2 : lr > 0.7 ? (1 - lr) / 0.3 : 1;
      const grad = ctx.createLinearGradient(s.x - s.len, s.y - s.vy * s.len / s.vx, s.x, s.y);
      grad.addColorStop(0, `rgba(${s.color[0]},${s.color[1]},${s.color[2]},0)`);
      grad.addColorStop(1, `rgba(${s.color[0]},${s.color[1]},${s.color[2]},${a * 0.6})`);
      ctx.beginPath();
      ctx.moveTo(s.x - s.len, s.y - s.vy * s.len / s.vx); ctx.lineTo(s.x, s.y);
      ctx.strokeStyle = grad; ctx.lineWidth = 1.5; ctx.stroke();
    }

    // ── Particles ──
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.life += 0.004; p.twinkle += p.twinkleSpeed; p.x += p.vx; p.y += p.vy;
      if (p.trail) { p.history.push({ x: p.x, y: p.y }); if (p.history.length > p.trailLen) p.history.shift(); }
      if (p.life > p.maxLife || p.y < -10) { this.particles[i] = this.createParticle(false); continue; }
      const lr = p.life / p.maxLife;
      const fade = lr < 0.1 ? lr * 10 : lr > 0.8 ? (1 - lr) * 5 : 1;
      const ta = p.alpha * fade * (0.5 + 0.5 * Math.sin(p.twinkle));
      if (p.trail && p.history.length > 1) {
        for (let j = 1; j < p.history.length; j++) {
          const t = j / p.history.length;
          ctx.beginPath();
          ctx.moveTo(p.history[j - 1].x, p.history[j - 1].y);
          ctx.lineTo(p.history[j].x, p.history[j].y);
          ctx.strokeStyle = `rgba(${p.color[0]},${p.color[1]},${p.color[2]},${ta * t * 0.4})`;
          ctx.lineWidth = p.r * t; ctx.stroke();
        }
      }
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${p.color[0]},${p.color[1]},${p.color[2]},${ta})`; ctx.fill();
    }
  }
}
