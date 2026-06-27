import { Injectable } from '@angular/core';

type RGB = [number, number, number];
type ShapeFn = (ctx: CanvasRenderingContext2D, scale: number) => void;

const TYPE_COLORS: RGB[] = [
  [201, 162, 39],
  [244, 63, 94],
  [14, 165, 233],
  [124, 58, 237],
  [16, 185, 129],
  [234, 179, 8],
  [251, 146, 60],
  [99, 102, 241],
];

const SHAPES: ShapeFn[] = [
  (ctx, scale) => {
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.ellipse(0, 8, 12, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-8, -4);
    ctx.lineTo(-14, -18);
    ctx.lineTo(-2, -8);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(8, -4);
    ctx.lineTo(14, -18);
    ctx.lineTo(2, -8);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, -4, 10, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  },
  (ctx, scale) => {
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.bezierCurveTo(10, -16, 18, -8, 18, 0);
    ctx.bezierCurveTo(18, 8, 12, 14, 6, 14);
    ctx.lineTo(10, 20);
    ctx.lineTo(3, 14);
    ctx.lineTo(0, 20);
    ctx.lineTo(-3, 14);
    ctx.lineTo(-10, 20);
    ctx.lineTo(-6, 14);
    ctx.bezierCurveTo(-12, 14, -18, 8, -18, 0);
    ctx.bezierCurveTo(-18, -8, -10, -16, 0, -16);
    ctx.closePath();
    ctx.fill();
  },
  (ctx, scale) => {
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.ellipse(18, -2, 10, 7, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 6, 11, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, -6, 9, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-5, -12);
    ctx.lineTo(-10, -22);
    ctx.lineTo(0, -14);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(5, -12);
    ctx.lineTo(10, -22);
    ctx.lineTo(0, -14);
    ctx.closePath();
    ctx.fill();
  },
  (ctx, scale) => {
    ctx.scale(scale, scale);
    ctx.lineWidth = 2;
    ctx.strokeStyle = ctx.fillStyle;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(16, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.stroke();
  },
];

interface Star {
  x: number;
  y: number;
  radius: number;
  alpha: number;
  twinkle: number;
  twinkleSpeed: number;
  color: RGB;
}

interface Card {
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  vy: number;
  rotation: number;
  rotationSpeed: number;
  color: RGB;
  alpha: number;
  pulse: number;
  pulseSpeed: number;
  holoOffset: number;
}

interface Silhouette {
  x: number;
  y: number;
  vx: number;
  vy: number;
  scale: number;
  rotation: number;
  rotationSpeed: number;
  shape: number;
  color: RGB;
  alpha: number;
  pulse: number;
  pulseSpeed: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: RGB;
  alpha: number;
  life: number;
  maxLife: number;
  twinkle: number;
  twinkleSpeed: number;
  trail: boolean;
  history: { x: number; y: number }[];
}

interface Beam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  vx1: number;
  vy1: number;
  vx2: number;
  vy2: number;
  color: RGB;
  alpha: number;
  life: number;
  maxLife: number;
  pulse: number;
  pulseSpeed: number;
}

interface Orb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: RGB;
  alpha: number;
  pulse: number;
  pulseSpeed: number;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  color: RGB;
  life: number;
  maxLife: number;
  delay: number;
}

@Injectable({ providedIn: 'root' })
export class LauncherCanvasService {
  private canvas?: HTMLCanvasElement;
  private ctx?: CanvasRenderingContext2D;
  private rafId = 0;
  private frameTimer: ReturnType<typeof setTimeout> | null = null;
  private frame = 0;
  private resizeHandler?: () => void;
  /** El loop está corriendo. Evita apilar dos cadenas de draw() al reanudar. */
  private running = false;
  /** Pausado por la app (ej. ruta tapada). Distinto de destroy(): conserva estado. */
  private paused = false;
  /** Fondo decorativo autónomo: 18fps baja el costo sin perder identidad visual. */
  private readonly frameIntervalMs = 1000 / 18;
  /** true si el usuario pidió menos animación a nivel SO. */
  private reducedMotion = false;
  /** Factor 0.4–1 según núcleos de CPU: menos partículas en equipos modestos. */
  private quality = 1;

  private stars: Star[] = [];
  private cards: Card[] = [];
  private silhouettes: Silhouette[] = [];
  private particles: Particle[] = [];
  private beams: Beam[] = [];
  private orbs: Orb[] = [];
  private shootingStars: ShootingStar[] = [];
  private glowSpriteCache = new Map<string, HTMLCanvasElement>();

  init(canvas: HTMLCanvasElement): void {
    this.destroy();
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    this.ctx = ctx;
    this.glowSpriteCache.clear();
    this.reducedMotion =
      typeof matchMedia === 'function' &&
      matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.quality = this.computeQuality();
    this.resize();
    this.resizeHandler = () => this.resize();
    window.addEventListener('resize', this.resizeHandler);
    this.initEntities();

    if (this.reducedMotion) {
      // Un solo frame estático: misma estética, cero animación.
      this.renderFrame();
      return;
    }

    this.startLoop();
  }

  destroy(): void {
    this.stopLoop();
    this.glowSpriteCache.clear();
    if (this.resizeHandler) {
      window.removeEventListener('resize', this.resizeHandler);
      this.resizeHandler = undefined;
    }
  }

  /**
   * Pausa el redibujado (ej. rutas con mucho contenido que tapan el fondo, como
   * collection/decks/shop). Conserva el estado para reanudar sin reinicializar.
   */
  pause(): void {
    this.paused = true;
    this.stopLoop();
  }

  /** Reanuda el redibujado si estaba pausado. */
  resume(): void {
    this.paused = false;
    if (!this.reducedMotion) {
      this.startLoop();
    }
  }

  private startLoop(): void {
    if (this.running || this.paused || this.reducedMotion || !this.canvas || !this.ctx) {
      return;
    }
    this.running = true;
    this.draw();
  }

  private stopLoop(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
    this.rafId = 0;
    if (this.frameTimer) {
      clearTimeout(this.frameTimer);
      this.frameTimer = null;
    }
  }

  /**
   * Factor para las entidades CARAS (orbes/beams/cards/siluetas: usan gradientes
   * por frame). Las partículas/estrellas son `arc`+`fill` baratas y casi no se
   * recortan: el ahorro real ya viene del throttle 30fps + pausa por pestaña.
   */
  private computeQuality(): number {
    const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
    if (cores <= 4) return 0.7;
    if (cores <= 8) return 0.85;
    return 1;
  }

  /** Entidades caras (gradiente por frame): escalan con `quality`. */
  private fx(base: number): number {
    return Math.max(1, Math.round(base * this.quality));
  }

  /** Partículas/estrellas baratas: piso alto, prácticamente sin recorte. */
  private cheap(base: number): number {
    return Math.max(1, Math.round(base * Math.max(0.9, this.quality)));
  }

  private initEntities(): void {
    this.stars = Array.from({ length: this.cheap(130) }, () => this.createStar());
    this.cards = [];
    this.silhouettes = Array.from({ length: this.fx(20) }, () => this.createSilhouette(true));
    this.particles = Array.from({ length: this.cheap(210) }, () => this.createParticle(true));
    this.beams = Array.from({ length: this.fx(8) }, () => this.createBeam());
    this.orbs = Array.from({ length: this.fx(16) }, () => this.createOrb(true));
    this.shootingStars = Array.from({ length: this.fx(6) }, () => this.createShootingStar(true));
  }

  private resize(): void {
    if (!this.canvas) {
      return;
    }

    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  private draw(): void {
    if (!this.running || !this.canvas || !this.ctx) {
      return;
    }

    this.renderFrame();
    this.frameTimer = setTimeout(() => {
      this.rafId = requestAnimationFrame(() => this.draw());
    }, this.frameIntervalMs);
  }

  private renderFrame(): void {
    if (!this.canvas || !this.ctx) {
      return;
    }

    this.frame++;
    const { width, height } = this.canvas;
    this.ctx.clearRect(0, 0, width, height);
    this.drawStars();
    this.drawBeams(width, height);
    this.drawOrbs(width, height);
    this.drawSilhouettes(width, height);
    this.drawShootingStars(width);
    this.drawParticles(height);
  }

  private drawStars(): void {
    const ctx = this.ctx!;
    this.stars.forEach((star) => {
      star.twinkle += star.twinkleSpeed;
      const alpha = star.alpha * (0.5 + 0.5 * Math.sin(star.twinkle));
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      ctx.fillStyle = this.rgba(star.color, alpha);
      ctx.fill();
    });
  }

  private drawBeams(width: number, height: number): void {
    const ctx = this.ctx!;
    this.beams.forEach((beam, index) => {
      beam.life += 0.004;
      beam.pulse += beam.pulseSpeed;
      beam.x1 += beam.vx1;
      beam.y1 += beam.vy1;
      beam.x2 += beam.vx2;
      beam.y2 += beam.vy2;
      if (beam.x1 < 0 || beam.x1 > width) beam.vx1 *= -1;
      if (beam.y1 < 0 || beam.y1 > height) beam.vy1 *= -1;
      if (beam.x2 < 0 || beam.x2 > width) beam.vx2 *= -1;
      if (beam.y2 < 0 || beam.y2 > height) beam.vy2 *= -1;
      if (beam.life > beam.maxLife) {
        this.beams[index] = this.createBeam();
        return;
      }

      const ratio = beam.life / beam.maxLife;
      const fade = ratio < 0.15 ? ratio / 0.15 : ratio > 0.75 ? (1 - ratio) / 0.25 : 1;
      const alpha = beam.alpha * fade * (0.6 + 0.4 * Math.sin(beam.pulse));
      const gradient = ctx.createLinearGradient(beam.x1, beam.y1, beam.x2, beam.y2);
      gradient.addColorStop(0, this.rgba(beam.color, 0));
      gradient.addColorStop(0.5, this.rgba(beam.color, alpha));
      gradient.addColorStop(1, this.rgba(beam.color, 0));
      ctx.beginPath();
      ctx.moveTo(beam.x1, beam.y1);
      ctx.lineTo(beam.x2, beam.y2);
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });
  }

  private drawOrbs(width: number, height: number): void {
    const ctx = this.ctx!;
    this.orbs.forEach((orb, index) => {
      orb.pulse += orb.pulseSpeed;
      orb.x += orb.vx;
      orb.y += orb.vy;
      if (orb.x < -80 || orb.x > width + 80 || orb.y < -80 || orb.y > height + 80) {
        this.orbs[index] = this.createOrb(false);
        return;
      }

      const alpha = orb.alpha * (0.7 + 0.3 * Math.sin(orb.pulse));
      this.drawGlowSprite(orb.x, orb.y, orb.radius, orb.color, alpha * 2, 'orb');
    });
  }

  private drawCards(width: number, height: number): void {
    const ctx = this.ctx!;
    this.cards.forEach((card, index) => {
      card.pulse += card.pulseSpeed;
      card.rotation += card.rotationSpeed;
      card.x += card.vx;
      card.y += card.vy;
      if (card.x < -120 || card.x > width + 120 || card.y < -120 || card.y > height + 120) {
        this.cards[index] = this.createCard(false);
        return;
      }

      const alpha = card.alpha * (0.8 + 0.2 * Math.sin(card.pulse));
      const halfWidth = card.width / 2;
      const halfHeight = card.height / 2;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(card.x, card.y);
      ctx.rotate(card.rotation);
      ctx.beginPath();
      ctx.roundRect(-halfWidth, -halfHeight, card.width, card.height, 3);
      ctx.fillStyle = this.rgba(card.color, 0.06);
      ctx.fill();
      ctx.strokeStyle = this.rgba(card.color, 0.4);
      ctx.lineWidth = 0.8;
      ctx.stroke();
      const shineX = -halfWidth + ((this.frame * 0.5 + card.holoOffset * 50) % (card.width + 20)) - 10;
      const gradient = ctx.createLinearGradient(shineX, -halfHeight, shineX + 8, halfHeight);
      gradient.addColorStop(0, 'rgba(255,255,255,0)');
      gradient.addColorStop(0.5, this.rgba(card.color, 0.3));
      gradient.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(-halfWidth, -halfHeight, card.width, card.height);
      ctx.restore();
    });
  }

  private drawSilhouettes(width: number, height: number): void {
    const ctx = this.ctx!;
    this.silhouettes.forEach((silhouette, index) => {
      silhouette.pulse += silhouette.pulseSpeed;
      silhouette.rotation += silhouette.rotationSpeed;
      silhouette.x += silhouette.vx;
      silhouette.y += silhouette.vy;
      if (
        silhouette.x < -150 ||
        silhouette.x > width + 150 ||
        silhouette.y < -150 ||
        silhouette.y > height + 150
      ) {
        this.silhouettes[index] = this.createSilhouette(false);
        return;
      }

      const alpha = silhouette.alpha * (0.8 + 0.2 * Math.sin(silhouette.pulse));
      const glowRadius = 50 * silhouette.scale;
      this.drawGlowSprite(
        silhouette.x,
        silhouette.y,
        glowRadius,
        silhouette.color,
        alpha * 0.4,
        'soft'
      );

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(silhouette.x, silhouette.y);
      ctx.rotate(silhouette.rotation);
      ctx.fillStyle = `rgb(${silhouette.color.join(',')})`;
      ctx.save();
      SHAPES[silhouette.shape](ctx, silhouette.scale);
      ctx.restore();
      ctx.restore();
    });
  }

  private drawShootingStars(width: number): void {
    const ctx = this.ctx!;
    this.shootingStars.forEach((star, index) => {
      if (star.delay > 0) {
        star.delay -= 0.008;
        return;
      }

      star.life += 0.012;
      star.x += star.vx;
      star.y += star.vy;
      if (star.life > star.maxLife || star.x > width + 40) {
        this.shootingStars[index] = this.createShootingStar(false);
        return;
      }

      const ratio = star.life / star.maxLife;
      const alpha = ratio < 0.2 ? ratio / 0.2 : ratio > 0.7 ? (1 - ratio) / 0.3 : 1;
      const startX = star.x - star.length;
      const startY = star.y - (star.vy * star.length) / star.vx;
      const gradient = ctx.createLinearGradient(startX, startY, star.x, star.y);
      gradient.addColorStop(0, this.rgba(star.color, 0));
      gradient.addColorStop(1, this.rgba(star.color, alpha * 0.7));
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(star.x, star.y);
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });
  }

  private drawParticles(height: number): void {
    const ctx = this.ctx!;
    this.particles.forEach((particle, index) => {
      particle.life += 0.004;
      particle.twinkle += particle.twinkleSpeed;
      particle.x += particle.vx;
      particle.y += particle.vy;
      if (particle.trail) {
        particle.history.push({ x: particle.x, y: particle.y });
        if (particle.history.length > 8) {
          particle.history.shift();
        }
      }

      if (particle.life > particle.maxLife || particle.y < -10) {
        this.particles[index] = this.createParticle(false);
        return;
      }

      const ratio = particle.life / particle.maxLife;
      const fade = ratio < 0.1 ? ratio * 10 : ratio > 0.8 ? (1 - ratio) * 5 : 1;
      const alpha = particle.alpha * fade * (0.5 + 0.5 * Math.sin(particle.twinkle));
      if (particle.trail && particle.history.length > 1) {
        for (let i = 1; i < particle.history.length; i++) {
          const trailRatio = i / particle.history.length;
          ctx.beginPath();
          ctx.moveTo(particle.history[i - 1].x, particle.history[i - 1].y);
          ctx.lineTo(particle.history[i].x, particle.history[i].y);
          ctx.strokeStyle = this.rgba(particle.color, alpha * trailRatio * 0.4);
          ctx.lineWidth = particle.radius * trailRatio;
          ctx.stroke();
        }
      }

      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
      ctx.fillStyle = this.rgba(particle.color, alpha);
      ctx.fill();
      if (particle.y > height + 20) {
        this.particles[index] = this.createParticle(false);
      }
    });
  }

  private createStar(): Star {
    return {
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      radius: this.random(0.2, 1.4),
      alpha: this.random(0.05, 0.3),
      twinkle: Math.random() * Math.PI * 2,
      twinkleSpeed: this.random(0.005, 0.025),
      color: this.randomColor(),
    };
  }

  private createCard(initial: boolean): Card {
    const width = this.random(24, 52);
    const side = Math.random() > 0.5;
    return {
      x: initial ? Math.random() * this.width : side ? -width : this.width + width,
      y: initial ? Math.random() * this.height : Math.random() * this.height,
      width,
      height: width * 1.4,
      vx: initial ? (Math.random() - 0.5) * 0.25 : (side ? 1 : -1) * this.random(0.05, 0.35),
      vy: (Math.random() - 0.5) * 0.18,
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: (Math.random() - 0.5) * 0.005,
      color: this.randomColor(),
      alpha: this.random(0.04, 0.18),
      pulse: Math.random() * Math.PI * 2,
      pulseSpeed: this.random(0.005, 0.018),
      holoOffset: Math.random() * Math.PI * 2,
    };
  }

  private createSilhouette(initial: boolean): Silhouette {
    const side = Math.random() > 0.5;
    return {
      x: initial ? Math.random() * this.width : side ? -80 : this.width + 80,
      y: initial ? Math.random() * this.height : Math.random() * this.height,
      vx: initial ? (Math.random() - 0.5) * 0.2 : (side ? 1 : -1) * this.random(0.05, 0.25),
      vy: (Math.random() - 0.5) * 0.14,
      scale: this.random(0.5, 2),
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: (Math.random() - 0.5) * 0.005,
      shape: Math.floor(Math.random() * SHAPES.length),
      color: this.randomColor(),
      alpha: this.random(0.04, 0.2),
      pulse: Math.random() * Math.PI * 2,
      pulseSpeed: this.random(0.008, 0.025),
    };
  }

  private createParticle(initial: boolean): Particle {
    return {
      x: Math.random() * this.width,
      y: initial ? Math.random() * this.height : this.height + 10,
      vx: (Math.random() - 0.5) * 0.55,
      vy: -this.random(0.1, 0.9),
      radius: this.random(0.4, 3.2),
      color: this.randomColor(),
      alpha: this.random(0.15, 0.55),
      life: initial ? Math.random() : 0,
      maxLife: this.random(0.5, 0.9),
      twinkle: Math.random() * Math.PI * 2,
      twinkleSpeed: this.random(0.01, 0.06),
      trail: Math.random() > 0.65,
      history: [],
    };
  }

  private createBeam(): Beam {
    return {
      x1: Math.random() * this.width,
      y1: Math.random() * this.height,
      x2: Math.random() * this.width,
      y2: Math.random() * this.height,
      vx1: (Math.random() - 0.5) * 0.5,
      vy1: (Math.random() - 0.5) * 0.5,
      vx2: (Math.random() - 0.5) * 0.5,
      vy2: (Math.random() - 0.5) * 0.5,
      color: this.randomColor(),
      alpha: this.random(0.02, 0.1),
      life: Math.random(),
      maxLife: this.random(0.4, 0.7),
      pulse: Math.random() * Math.PI * 2,
      pulseSpeed: this.random(0.01, 0.04),
    };
  }

  private createOrb(initial: boolean): Orb {
    const side = Math.random() > 0.5;
    return {
      x: initial ? Math.random() * this.width : side ? -40 : this.width + 40,
      y: initial ? Math.random() * this.height : Math.random() * this.height,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      radius: this.random(10, 32),
      color: this.randomColor(),
      alpha: this.random(0.02, 0.12),
      pulse: Math.random() * Math.PI * 2,
      pulseSpeed: this.random(0.005, 0.02),
    };
  }

  private createShootingStar(initial: boolean): ShootingStar {
    return {
      x: initial ? Math.random() * this.width : -20,
      y: initial ? Math.random() * this.height * 0.5 : Math.random() * this.height * 0.4,
      vx: this.random(2.5, 5.5),
      vy: this.random(0.4, 1.8),
      length: this.random(40, 90),
      color: this.randomColor(),
      life: initial ? Math.random() : 0,
      maxLife: this.random(0.1, 0.35),
      delay: initial ? Math.random() : this.random(0.1, 1),
    };
  }

  private random(min: number, max: number): number {
    return Math.random() * (max - min) + min;
  }

  private randomColor(): RGB {
    return TYPE_COLORS[Math.floor(Math.random() * TYPE_COLORS.length)];
  }

  private rgba(color: RGB, alpha: number): string {
    return `rgba(${color[0]},${color[1]},${color[2]},${Math.max(0, alpha)})`;
  }

  private drawGlowSprite(
    x: number,
    y: number,
    radius: number,
    color: RGB,
    alpha: number,
    variant: 'orb' | 'soft'
  ): void {
    const ctx = this.ctx!;
    const sprite = this.getGlowSprite(color, radius, variant);
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
  }

  private getGlowSprite(color: RGB, radius: number, variant: 'orb' | 'soft'): HTMLCanvasElement {
    const roundedRadius = Math.max(1, Math.round(radius));
    const key = `${variant}:${color.join(',')}:${roundedRadius}`;
    const cached = this.glowSpriteCache.get(key);
    if (cached) {
      return cached;
    }

    const size = roundedRadius * 2;
    const sprite = document.createElement('canvas');
    sprite.width = size;
    sprite.height = size;
    const spriteCtx = sprite.getContext('2d')!;
    const gradient = spriteCtx.createRadialGradient(
      roundedRadius,
      roundedRadius,
      0,
      roundedRadius,
      roundedRadius,
      roundedRadius
    );
    gradient.addColorStop(0, `rgba(${color[0]},${color[1]},${color[2]},1)`);
    if (variant === 'orb') {
      gradient.addColorStop(0.4, `rgba(${color[0]},${color[1]},${color[2]},0.5)`);
    }
    gradient.addColorStop(1, `rgba(${color[0]},${color[1]},${color[2]},0)`);
    spriteCtx.fillStyle = gradient;
    spriteCtx.fillRect(0, 0, size, size);
    this.glowSpriteCache.set(key, sprite);
    return sprite;
  }

  private get width(): number {
    return this.canvas?.width ?? window.innerWidth;
  }

  private get height(): number {
    return this.canvas?.height ?? window.innerHeight;
  }
}
