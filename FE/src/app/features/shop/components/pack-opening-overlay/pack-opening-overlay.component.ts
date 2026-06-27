import { ChangeDetectionStrategy, Component, ElementRef, input, output, signal, computed, effect, afterNextRender, inject, viewChild, DestroyRef } from '@angular/core';
import { BoosterPack } from '../../../../shared/models/shop.models';
import { Card } from '../../../../shared/models/card.models';
import { PackTheme } from '../../services/shop-theme.service';
import { RarityService } from '../../services/rarity.service';
import { AudioService } from '../../../../shared/services/audio.service';
import { AnimationService } from '../../../../core/services/animation.service';
import { CardRevealComponent } from '../card-reveal/card-reveal.component';
import { PackSummaryComponent, SummaryCard } from '../pack-summary/pack-summary.component';
import { TranslatePipe } from '@ngx-translate/core';

export type OpeningPhase = 'intro' | 'selector' | 'opening' | 'reveal' | 'pack-summary' | 'total-summary';

interface RevealedCard {
  id: string; name: string; emoji: string; type: string; typeIcon: string;
  rarity: string; hp: string | number; isNew: boolean; imageUrl: string;
}

export interface OpeningBatchItem {
  pack: BoosterPack;
  theme: PackTheme;
  cards: RevealedCard[];
}

@Component({
  selector: 'app-pack-opening-overlay',
  standalone: true,
  imports: [CardRevealComponent, PackSummaryComponent, TranslatePipe],
  templateUrl: './pack-opening-overlay.component.html',
  styleUrl: './pack-opening-overlay.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'onEsc()',
    '(keydown.tab)': 'onTab($event)',
  },
})
export class PackOpeningOverlayComponent {
  /** Todos los sobres comprados (ya abiertos en el backend). */
  readonly batch = input.required<OpeningBatchItem[]>();

  readonly close = output<void>();
  readonly goToCollection = output<void>();

  // ── Secuencia multi-sobre ──
  /** Índices del batch aún sin abrir. */
  readonly remaining = signal<number[]>([]);
  /** Índice (en batch) del sobre que se está abriendo (null en el selector). */
  readonly currentIndex = signal<number | null>(null);
  private _initialized = false;

  readonly isMulti = computed(() => this.batch().length > 1);
  readonly seqTotal = computed(() => this.batch().length);
  readonly seqCurrent = computed(() => this.batch().length - this.remaining().length + 1);

  /** Sobre actual y derivados (mantienen la API interna pack()/theme()/cards()). */
  readonly current = computed<OpeningBatchItem | null>(() => {
    const i = this.currentIndex();
    return i !== null ? this.batch()[i] ?? null : null;
  });
  readonly pack = computed<BoosterPack>(() => this.current()?.pack ?? this.batch()[0].pack);
  readonly theme = computed<PackTheme>(() => this.current()?.theme ?? this.batch()[0].theme);
  readonly cards = computed<RevealedCard[]>(() => this.current()?.cards ?? []);
  /** Todas las cartas de todos los sobres (para el summary total). */
  readonly allCards = computed<RevealedCard[]>(() => this.batch().flatMap(b => b.cards));

  // ── Estado del selector 3D (coverflow) ──
  readonly selectedRingIndex = signal(0);
  readonly remainingItems = computed(() => this.remaining().map(i => this.batch()[i]));

  readonly phase = signal<OpeningPhase>('intro');
  /** Cantidad de giros realizados. 0 = dorso a la vista; n = carta n-ésima mostrada. */
  readonly flips = signal(0);
  /** Transición intro (sobre flotante) → opening (desfragmentación). */
  readonly introExiting = signal(false);
  /** Transición selector 3D → intro (fade out del selector). */
  readonly selectorExiting = signal(false);
  /** Animación de salida del overlay completo (close / goToCollection). */
  readonly closing = signal(false);

  /* ── Modelo de flip continuo: dos caras (A/B) que alternan contenido ──
     A es visible en giros pares, B en impares. A la cara OCULTA se le precarga
     la próxima carta, de modo que cada giro muestra la siguiente carta (nunca
     el dorso, salvo el inicial). El contenido se maneja con signals (no
     computed) para poder actualizar la cara saliente sólo cuando ya quedó
     oculta y no mostrar por error la carta posterior. */
  readonly faceA = signal<RevealedCard | null>(null);
  readonly faceB = signal<RevealedCard | null>(null);
  readonly rotation = computed(() => this.flips() * -180);

  /** Rareza normalizada de la carta a la vista (common cuando se ve el dorso).
   *  Dirige el gradiente de fondo del reveal. */
  readonly revealRarity = computed(() => {
    const c = this.cards()[this.flips() - 1];
    return c ? this.rarityService.toNormalizedRarity(c.rarity) : 'common';
  });

  private readonly FLIP_MS = 800;
  private isFlipping = false;
  /** Oculta la imagen original del sobre cuando se generan los fragmentos. */
  readonly fragmenting = signal(false);

  /** Contenedor del sobre en la fase opening (donde se inyectan los fragmentos). */
  readonly packHost = viewChild<ElementRef<HTMLElement>>('packFragmentHost');

  /** Grid de fragmentos: columnas × filas. Bloques ~cuadrados en un sobre alto. */
  private readonly FRAG_COLS = 8;
  private readonly FRAG_ROWS = 12;

  private fragTimeline: gsap.core.Timeline | null = null;
  private fragmentLayer: HTMLElement | null = null;

  // ── Fuegos artificiales (sólo mientras se ve una carta holo ex) ──
  readonly fxCanvas = viewChild<ElementRef<HTMLCanvasElement>>('fireworksCanvas');
  readonly showFireworks = computed(() => {
    if (this.phase() !== 'reveal') return false;
    const c = this.cards()[this.flips() - 1];
    return c ? this.isHoloEx(c.rarity) : false;
  });
  private fxCtx: CanvasRenderingContext2D | null = null;
  private fxParticles: { x: number; y: number; vx: number; vy: number; r: number; color: string; alpha: number }[] = [];
  private fxRaf = 0;
  private fxNextSpawn = 0;
  private fxRunning = false;

  private readonly audioService = inject(AudioService);
  private readonly anim = inject(AnimationService);
  private readonly destroyRef = inject(DestroyRef);

  constructor(
    private readonly rarityService: RarityService,
    private readonly elementRef: ElementRef<HTMLElement>,
  ) {
    afterNextRender(() => {
      const closeBtn = this.elementRef.nativeElement.querySelector('.pack-close') as HTMLElement | null;
      closeBtn?.focus();
    });

    // Inicializa la secuencia según la cantidad de sobres comprados.
    effect(() => {
      const b = this.batch();
      if (this._initialized || b.length === 0) return;
      this._initialized = true;
      if (b.length > 1) {
        this.remaining.set(b.map((_, i) => i));
        this.phase.set('selector');
      } else {
        this.currentIndex.set(0);
        this.remaining.set([0]);
        this.phase.set('intro');
      }
    });

    // Arranca/detiene los fuegos según haya o no una carta holo ex a la vista.
    effect(() => {
      const on = this.showFireworks();
      const canvas = this.fxCanvas()?.nativeElement;
      if (on && canvas) {
        this.startFireworks(canvas);
      } else if (!on) {
        this.stopFireworks();
      }
    });

    // Limpieza ante destrucción del componente (cambio de pack / cierre).
    this.destroyRef.onDestroy(() => {
      this.teardownFragments();
      this.stopFireworks();
    });
  }

  private isHoloEx(rarity: string): boolean {
    const r = (rarity ?? '').toLowerCase();
    return r.includes('holo') && r.includes('ex');
  }

  startOpening(): void {
    if (this.introExiting()) return;
    // SFX puntual de la apertura/desfragmentación del sobre (distinto del tema
    // de fondo de la secuencia, bg_music_opening_pack.mp3, que maneja el ShopComponent).
    this.audioService.playSfx('/audio/opening_pack.mp3');

    // Resetea cualquier tilt activo para que el sobre quede plano antes de salir.
    const front = this.elementRef.nativeElement.querySelector('.pack-3d .pack-front') as HTMLElement | null;
    if (front) {
      front.classList.remove('tilting');
      front.style.transform = '';
    }

    // Fase de transición secuenciada: 1) fade out de textos, 2) el sobre sube
    // a su posición de desfragmentación, y recién entonces 3) se desfragmenta.
    this.introExiting.set(true);
    setTimeout(() => {
      this.phase.set('opening');
      // Espera a que la fase opening renderice y tenga layout para medir el sobre.
      requestAnimationFrame(() => requestAnimationFrame(() => this.startDisintegration()));
    }, 780);
  }

  // ── Selector 3D (multi-sobre) ──

  private goSelector(): void {
    this.selectedRingIndex.set(0);
    this.currentIndex.set(null);
    this.phase.set('selector');
  }

  /** Offset (con wrap circular) de un sobre respecto del que está al frente. */
  private ringOffset(i: number): number {
    const n = this.remainingItems().length;
    let o = i - this.selectedRingIndex();
    if (o > n / 2) o -= n;
    if (o < -n / 2) o += n;
    return o;
  }

  /** Transform coverflow: el central al frente, los vecinos en abanico a los lados. */
  selectorTransform(i: number): string {
    const o = this.ringOffset(i);
    const x = o * 150;
    const z = -Math.abs(o) * 90;
    const ry = o * -38;
    const sc = Math.max(0.6, 1 - Math.abs(o) * 0.12);
    return `translateX(${x}px) translateZ(${z}px) rotateY(${ry}deg) scale(${sc})`;
  }

  /** Sólo se ven el central y dos vecinos a cada lado. */
  selectorOpacity(i: number): number {
    return Math.abs(this.ringOffset(i)) > 2 ? 0 : 1;
  }

  selectorZ(i: number): number {
    return 100 - Math.abs(this.ringOffset(i));
  }

  selectorPrev(): void {
    this.audioService.playSfx('/audio/button-click.m4a');
    const n = this.remainingItems().length;
    this.selectedRingIndex.set((this.selectedRingIndex() - 1 + n) % n);
  }

  selectorNext(): void {
    this.audioService.playSfx('/audio/button-click.m4a');
    const n = this.remainingItems().length;
    this.selectedRingIndex.set((this.selectedRingIndex() + 1) % n);
  }

  /** Duración del fade out del selector antes de mostrar la intro (ms). */
  private static readonly SELECTOR_FADE_MS = 350;

  /** Click en un sobre: si es el del frente lo abre, si no lo trae al frente. */
  onSelectorPackClick(ringIndex: number): void {
    if (this.selectorExiting()) return;
    this.audioService.playSfx('/audio/button-click.m4a');
    if (ringIndex === this.selectedRingIndex()) {
      const batchIndex = this.remaining()[ringIndex];
      // Fade out del selector → recién después se muestra el sobre flotante (intro).
      this.selectorExiting.set(true);
      setTimeout(() => {
        this.selectorExiting.set(false);
        this.selectPack(batchIndex);
      }, PackOpeningOverlayComponent.SELECTOR_FADE_MS);
    } else {
      this.selectedRingIndex.set(ringIndex);
    }
  }

  /** Selecciona un sobre del batch y muestra su sobre flotante (intro) antes de abrir. */
  selectPack(batchIndex: number): void {
    this.currentIndex.set(batchIndex);
    this.introExiting.set(false);
    this.phase.set('intro');
  }

  /** Salta toda la secuencia → summary total de todos los sobres. */
  skipAll(): void {
    this.audioService.playSfx('/audio/button-click.m4a');
    this.phase.set('total-summary');
  }

  /** Tras revelar todas las cartas del sobre actual. */
  private finishReveal(): void {
    this.phase.set(this.isMulti() ? 'pack-summary' : 'total-summary');
  }

  /** Continuar desde el summary individual de un sobre. */
  onPackContinue(): void {
    const idx = this.currentIndex();
    if (idx !== null) {
      this.remaining.update(r => r.filter(i => i !== idx));
    }
    const rem = this.remaining();
    if (rem.length === 0) {
      this.phase.set('total-summary');
    } else if (rem.length === 1) {
      this.selectPack(rem[0]); // último sobre: muestra el sobre flotante (sin selector)
    } else {
      this.goSelector();
    }
  }

  /** Decide el efecto de desfragmentación según el contexto. */
  private startDisintegration(): void {
    const host = this.packHost()?.nativeElement;

    // Reduced motion: sin efecto, directo al reveal.
    if (this.anim.isMotionReduced()) {
      this.enterReveal();
      return;
    }

    // Packs con asset real → desfragmentación en cuadrícula (estilo informático).
    if (host && this.theme().imageUrl) {
      this.buildAndAnimateFragments(host, this.theme().imageUrl!);
      return;
    }

    // Fallback (placeholder sin imagen): fundido simple del sobre.
    if (host) {
      this.anim.to(host, {
        opacity: 0, scale: 0.9, duration: 0.6, ease: 'power2.in',
        onComplete: () => this.enterReveal(),
      });
      return;
    }

    this.enterReveal();
  }

  /** Genera la cuadrícula de fragmentos sobre el sobre y los anima con GSAP. */
  private buildAndAnimateFragments(host: HTMLElement, imageUrl: string): void {
    const w = host.offsetWidth;
    const h = host.offsetHeight;
    const cols = this.FRAG_COLS;
    const rows = this.FRAG_ROWS;
    const fragW = w / cols;
    const fragH = h / rows;

    // OJO: los fragmentos se crean con createElement, así que NO reciben el
    // atributo de encapsulación de Angular y el CSS scopeado del componente no
    // les aplica. Por eso los estilos base se setean inline acá.
    const layer = document.createElement('div');
    layer.style.position = 'absolute';
    layer.style.top = '0';
    layer.style.left = '0';
    layer.style.width = '100%';
    layer.style.height = '100%';
    layer.style.zIndex = '4';
    layer.style.pointerEvents = 'none';

    const fragments: HTMLElement[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const frag = document.createElement('div');
        frag.style.position = 'absolute';
        frag.style.width = `${fragW}px`;
        frag.style.height = `${fragH}px`;
        frag.style.left = `${c * fragW}px`;
        frag.style.top = `${r * fragH}px`;
        frag.style.backgroundImage = `url("${imageUrl}")`;
        frag.style.backgroundRepeat = 'no-repeat';
        frag.style.backgroundSize = `${w}px ${h}px`;
        frag.style.backgroundPosition = `${-c * fragW}px ${-r * fragH}px`;
        frag.style.filter = 'brightness(1) contrast(1)';
        frag.style.boxShadow = '0 0 0 0 rgba(255, 255, 255, 0)';
        frag.style.willChange = 'transform, opacity, filter, box-shadow';
        frag.style.backfaceVisibility = 'hidden';
        layer.appendChild(frag);
        fragments.push(frag);
      }
    }

    host.appendChild(layer);
    this.fragmentLayer = layer;
    // Oculta la imagen original ahora que los fragmentos la reemplazan visualmente.
    this.fragmenting.set(true);

    this.fragTimeline = this.anim.timeline({
      onComplete: () => {
        this.teardownFragments();
        this.enterReveal();
      },
    });

    // Dos etapas por bloque:
    //  1) se enciende y se convierte en un bloque de energía brillante (en el sitio);
    //  2) vuela hacia arriba, se dispersa, encoge/rota y recién ahí desaparece.
    // El stagger por filas (axis 'y', from 'start') hace la cascada arriba→abajo.
    this.fragTimeline.to(fragments, {
      keyframes: [
        {
          filter: 'brightness(3.5) contrast(1.8)',
          boxShadow: '0 0 20px 5px rgba(255, 255, 255, 0.85)',
          scale: 1.08,
          duration: 0.45,
          ease: 'power1.in',
        },
        {
          y: () => -170 - Math.random() * 220,
          x: () => (Math.random() - 0.5) * 170,
          rotation: () => (Math.random() - 0.5) * 240,
          scale: 0.12,
          opacity: 0,
          filter: 'brightness(6) contrast(2.2)',
          boxShadow: '0 0 34px 12px rgba(255, 255, 255, 0.95)',
          duration: 0.85,
          ease: 'power2.in',
        },
      ],
      stagger: { each: 0.07, grid: [rows, cols], from: 'start', axis: 'y' },
    });
  }

  /** Mata la timeline y elimina los fragmentos del DOM. */
  private teardownFragments(): void {
    if (this.fragTimeline) {
      this.fragTimeline.kill();
      this.fragTimeline = null;
    }
    if (this.fragmentLayer) {
      this.fragmentLayer.remove();
      this.fragmentLayer = null;
    }
  }

  /* ── Fuegos artificiales (canvas) ── */
  private startFireworks(canvas: HTMLCanvasElement): void {
    if (this.fxRunning || this.anim.isMotionReduced()) return;
    canvas.width = canvas.clientWidth || window.innerWidth;
    canvas.height = canvas.clientHeight || window.innerHeight;
    this.fxCtx = canvas.getContext('2d');
    if (!this.fxCtx) return;
    this.fxParticles = [];
    this.fxNextSpawn = 0;
    this.fxRunning = true;
    this.spawnFirework(canvas.width / 2, canvas.height * 0.4);
    this.fxRaf = requestAnimationFrame((t) => this.fxFrame(t, canvas));
  }

  private stopFireworks(): void {
    if (!this.fxRunning && !this.fxRaf) return;
    this.fxRunning = false;
    if (this.fxRaf) {
      cancelAnimationFrame(this.fxRaf);
      this.fxRaf = 0;
    }
    this.fxParticles = [];
    this.fxCtx?.clearRect(0, 0, this.fxCtx.canvas.width, this.fxCtx.canvas.height);
  }

  private spawnFirework(x: number, y: number): void {
    const count = 100;
    const power = 7;
    const hue = Math.floor(Math.random() * 360);
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 / count) * i;
      const speed = Math.random() * power;
      this.fxParticles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 2,
        color: `hsl(${hue + Math.floor(Math.random() * 25)}, ${70 + Math.floor(Math.random() * 10)}%, ${55 + Math.floor(Math.random() * 10)}%)`,
        alpha: 1,
      });
    }
  }

  private fxFrame(now: number, canvas: HTMLCanvasElement): void {
    if (!this.fxRunning || !this.fxCtx) return;
    const ctx = this.fxCtx;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Lanza un cohete nuevo cada cierto tiempo, mientras siga activa.
    if (now >= this.fxNextSpawn) {
      const blank = 60;
      const rx = Math.random() * (w - 2 * blank) + blank;
      const ry = Math.random() * (h * 0.65 - blank) + blank;
      this.spawnFirework(rx, ry);
      this.fxNextSpawn = now + (Math.random() * 1200 + 500);
    }

    const gravity = 0.03;
    const friction = 0.99;
    for (let i = this.fxParticles.length - 1; i >= 0; i--) {
      const p = this.fxParticles[i];
      p.vx *= friction;
      p.vy *= friction;
      p.vy += gravity;
      p.x += p.vx;
      p.y += p.vy;
      p.alpha -= 0.008;
      if (p.alpha <= 0) {
        this.fxParticles.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.restore();
    }

    this.fxRaf = requestAnimationFrame((t) => this.fxFrame(t, canvas));
  }

  private rarityTier(rarity: string): 'common' | 'rare' | 'epic' | 'legendary' {
    const r = rarity?.toLowerCase() ?? '';
    if (r === 'legendary' || r === 'rare holo ex') return 'legendary';
    if (this.rarityService.isEpicRarity(rarity)) return 'epic';
    if (r === 'rare' || r === 'rare holo') return 'rare';
    return 'common';
  }

  private sfxForRarity(rarity: string): string {
    const tier = this.rarityTier(rarity);
    if (tier === 'legendary') return this.audioService.pickWeighted([
      { src: '/audio/wow-sound-effect.mp3',    weight: 85 },
      { src: '/audio/boee-special-ex-sfx.mp3', weight: 15 },
    ]);
    if (tier === 'epic') return '/audio/ultra_rare_card_opening.mp3';
    if (tier === 'rare') return '/audio/rare_card_opening.mp3';
    return '/audio/card-change.mp3';
  }

  /** Inicia la fase de revelado: dorso a la vista y primera carta precargada
   *  en la cara oculta. */
  private enterReveal(): void {
    this.flips.set(0);
    this.faceA.set(null);                       // cara visible inicial: dorso
    this.faceB.set(this.cards()[0] ?? null);    // cara oculta: 1ª carta precargada
    this.isFlipping = false;
    this.phase.set('reveal');
  }

  /** Cada tap gira la carta para revelar la siguiente; tras la última, summary. */
  advance(): void {
    if (this.isFlipping) return;
    const total = this.cards().length;
    const f = this.flips();

    // Ya se reveló la última carta → ir al resumen.
    if (f >= total) {
      setTimeout(() => this.finishReveal(), 400);
      return;
    }

    // La carta a revelar (cards[f]) ya está precargada en la cara oculta.
    this.isFlipping = true;
    this.flips.set(f + 1); // dispara la rotación (rotation = flips * -180)

    const card = this.cards()[f];
    if (card) {
      const tier = this.rarityTier(card.rarity);
      // duck=false: el tema de la apertura no debe atenuarse por los SFX.
      this.audioService.playSfx('/audio/pass_card_opening.mp3');
      if (tier === 'legendary' || tier === 'epic' || tier === 'rare') {
        this.audioService.playSfxRarity(this.sfxForRarity(card.rarity), tier, false);
      }
    }

    // Precarga la PRÓXIMA carta en la cara que recién quedó saliente, pero sólo
    // pasada la mitad del giro (cuando ya no es visible), para no mostrar la
    // carta posterior durante los primeros grados de rotación.
    const next = this.cards()[f + 1] ?? null;
    const outgoingIsA = f % 2 === 0;
    setTimeout(() => {
      if (outgoingIsA) this.faceA.set(next); else this.faceB.set(next);
    }, this.FLIP_MS * 0.55);
    setTimeout(() => { this.isFlipping = false; }, this.FLIP_MS);
  }

  /** Salta el revelado del sobre actual y va a su resumen. */
  skipToSummary(): void {
    this.audioService.playSfx('/audio/button-click.m4a');
    this.finishReveal();
  }

  /** 3D tilt siguiendo el mouse sobre el sobre sin abrir (mismo gesto que
   *  el spotlight de Collection). El tilt se aplica sobre `.pack-front`. */
  onPackTilt(event: MouseEvent): void {
    const wrap = event.currentTarget as HTMLElement;
    const front = wrap.querySelector('.pack-front') as HTMLElement | null;
    if (!front) return;
    const rect = wrap.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;

    front.classList.add('tilting');
    front.style.transform =
      `perspective(900px) rotateX(${((py - 0.5) * -17.6).toFixed(1)}deg) rotateY(${((px - 0.5) * 17.6).toFixed(1)}deg) scale(1.044)`;
  }

  onPackTiltLeave(event: MouseEvent): void {
    const wrap = event.currentTarget as HTMLElement;
    const front = wrap.querySelector('.pack-front') as HTMLElement | null;
    if (!front) return;
    // Quitar `.tilting` reactiva la transición de transform (0.35s). Si cambiamos
    // la clase y el transform en el mismo frame, el navegador no registra la
    // transición a tiempo y el reset es instantáneo (el "temblor"). Forzamos un
    // reflow para commitear la transición ANTES de cambiar el valor, y volvemos a
    // una pose neutra EXPLÍCITA (no '') porque transicionar hacia `none` tampoco
    // se interpola.
    front.classList.remove('tilting');
    void front.offsetHeight; // fuerza reflow → la transición queda activa
    front.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) scale(1)';
  }

  private closeWithAnimation(emitFn: () => void): void {
    if (this.closing()) return;
    this.closing.set(true);
    setTimeout(() => emitFn(), 350);
  }

  onEsc(): void {
    if (this.phase() === 'total-summary') {
      this.closeWithAnimation(() => this.close.emit());
    }
  }

  onClose(): void {
    this.audioService.playSfx('/audio/button-click.m4a');
    this.closeWithAnimation(() => this.close.emit());
  }

  onGoToCollection(): void {
    this.audioService.playSfx('/audio/button-click.m4a');
    this.closeWithAnimation(() => this.goToCollection.emit());
  }

  toSummaryCards(list: RevealedCard[]): SummaryCard[] {
    return list.map(c => ({
      id: c.id,
      name: c.name,
      emoji: c.emoji,
      rarity: c.rarity,
      hp: c.hp,
      isNew: c.isNew,
      imageUrl: c.imageUrl,
    }));
  }

  /** Focus trapping: cycle Tab inside the overlay */
  onTab(event: Event): void {
    const kbEvent = event as KeyboardEvent;
    const overlay = this.elementRef.nativeElement;
    const focusable = overlay.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    if (focusable.length === 0) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (kbEvent.shiftKey) {
      if (document.activeElement === first) {
        last.focus();
        kbEvent.preventDefault();
      }
    } else {
      if (document.activeElement === last) {
        first.focus();
        kbEvent.preventDefault();
      }
    }
  }
}
