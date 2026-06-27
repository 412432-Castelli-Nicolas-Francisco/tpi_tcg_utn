import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { Card } from '../../models/card.models';

const RARITY_COLORS: Record<string, string> = {
  common: '#9ca3af',
  uncommon: '#10b981',
  rare: '#0ea5e9',
  epic: '#a855f7',
  holo: '#c9a227',
  legendary: '#f59e0b',
};

const RARITY_GLOWS: Record<string, string> = {
  common: 'rgba(156,163,175,0.2)',
  uncommon: 'rgba(16,185,129,0.25)',
  rare: 'rgba(14,165,233,0.3)',
  epic: 'rgba(168,85,247,0.35)',
  holo: 'rgba(201,162,39,0.4)',
  legendary: 'rgba(245,158,11,0.5)',
};

@Component({
  selector: 'app-card-item',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="card-item"
      [class.draggable]="draggable()"
      [class.not-owned]="!owned()"
      [attr.draggable]="draggable() ? 'true' : null"
      [style.--rarity-color]="rarityColor()"
      [style.--rarity-glow]="rarityGlow()"
      (dragstart)="onDragStart($event)"
      (mouseenter)="positionTooltip($event)"
      (pointermove)="onPointerMove($event)"
      (pointerleave)="onPointerLeave($event)"
      (click)="onClick()"
    >
      <div class="card-image-wrapper">
        @if (imageError()) {
          <div class="card-placeholder">
            <svg viewBox="0 0 40 56" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect x="2" y="2" width="36" height="52" rx="4" stroke="currentColor" stroke-width="1.5" stroke-opacity="0.4"/>
              <rect x="6" y="8" width="28" height="20" rx="2" fill="currentColor" fill-opacity="0.15"/>
              <line x1="6" y1="34" x2="34" y2="34" stroke="currentColor" stroke-width="1.5" stroke-opacity="0.25"/>
              <line x1="6" y1="40" x2="24" y2="40" stroke="currentColor" stroke-width="1.5" stroke-opacity="0.15"/>
            </svg>
            <span class="card-placeholder-name">{{ card().name }}</span>
          </div>
        } @else {
          <img
            [src]="card().imageSmallUrl"
            [alt]="card().name"
            [loading]="index() < 12 ? 'eager' : 'lazy'"
            [attr.fetchpriority]="index() < 12 ? 'high' : null"
            width="245"
            height="342"
            draggable="false"
            (error)="onImageError()"
          />
        }

        @if (!owned()) {
          <div class="not-owned-overlay" aria-hidden="true"></div>
        }

        <!-- Hover tooltip with quick specs -->
        <div class="card-tooltip" role="tooltip">
          <div class="tooltip-head">
            <span class="tooltip-name">{{ card().name }}</span>
            @if (card().hp) {
              <span class="tooltip-hp">HP {{ card().hp }}</span>
            }
          </div>
          <div class="tooltip-meta">
            <span class="tooltip-supertype">{{ card().supertype }}</span>
            @if (card().rarity) {
              <span class="tooltip-dot">·</span>
              <span class="tooltip-rarity" [style.color]="rarityColor()">{{ card().rarity }}</span>
            }
          </div>
          @if (card().types?.length) {
            <div class="tooltip-types">
              @for (t of card().types; track t) {
                <span class="tooltip-type" [attr.data-type]="t">{{ t }}</span>
              }
            </div>
          }
        </div>
      </div>
    </div>
  `,
  styles: `
    .card-item {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 0;
      border: 0;
      border-radius: 0;
      background: transparent;
      cursor: pointer;
      transform:
        perspective(700px)
        rotateX(var(--tilt-y, 0deg))
        rotateY(var(--tilt-x, 0deg));
      transform-style: preserve-3d;
      transition: transform 0.22s ease;
      max-width: 100%;
    }

    /* Promover a capa GPU sólo durante el hover, no permanentemente:
       con cientos de cartas, un will-change fijo consume GPU de más. */
    .card-item:hover {
      z-index: 100;
      will-change: transform;
    }

    .card-item.draggable {
      cursor: grab;
    }

    .card-item.draggable:active {
      cursor: grabbing;
    }

    .card-image-wrapper {
      position: relative;
      width: 100%;
      aspect-ratio: 245 / 342;
      overflow: visible;
      background: transparent;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .card-image-wrapper img {
      width: 100%;
      height: 100%;
      object-fit: contain;
      display: block;
      /* box-shadow en vez de filter:drop-shadow: la sombra de un filtro convierte
         cada carta en su propia capa GPU (con 146 cartas son 146 capas que se
         recomponen en cada frame). box-shadow es mucho más barato y NO promueve
         capa por carta. El border-radius hace que la sombra siga las esquinas
         redondeadas de la carta (≈ radio estándar TCG 5% / 3.6%). */
      border-radius: 5% / 3.6%;
      box-shadow: 0 14px 20px rgba(0, 0, 0, 0.6);
      transition: box-shadow 0.25s ease;
      transform: translateZ(0.01px);
      backface-visibility: hidden;
    }

    .card-item:hover .card-image-wrapper img {
      box-shadow:
        0 22px 28px rgba(0, 0, 0, 0.6),
        0 0 18px var(--rarity-glow);
    }

    /* ── Hover tooltip (always to the right) ── */
    .card-tooltip {
      position: absolute;
      top: 50%;
      left: calc(100% + 10px);
      transform: translate(-6px, -50%);
      z-index: 20;
      min-width: 150px;
      max-width: 200px;
      padding: 8px 10px;
      border-radius: 8px;
      background: rgba(10, 11, 16, 0.92);
      border: 1px solid var(--rarity-color);
      box-shadow: 0 10px 24px rgba(0, 0, 0, 0.55), 0 0 14px var(--rarity-glow);
      opacity: 0;
      pointer-events: none;
      transition: opacity 180ms ease, transform 200ms ease;
      font-family: "Montserrat", system-ui, -apple-system, "Segoe UI", Arial, sans-serif;
    }
    /* El backdrop-filter es muy caro en GPU; sólo se activa en el tooltip visible
       (hover). Antes vivía en las ~146 tarjetas a la vez, repintándose por frame. */
    .card-item:hover .card-tooltip {
      opacity: 1;
      transform: translate(0, -50%);
      transition-delay: 200ms;
      backdrop-filter: blur(8px);
    }

    .card-item.tooltip-left .card-tooltip {
      left: auto;
      right: calc(100% + 10px);
      transform: translate(6px, -50%);
    }
    .card-item.tooltip-left:hover .card-tooltip {
      transform: translate(0, -50%);
    }

    .tooltip-head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 4px;
    }
    .tooltip-name {
      font-size: 11px;
      font-weight: 600;
      color: #f0e8d0;
      letter-spacing: 0.01em;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .tooltip-hp {
      flex-shrink: 0;
      font-size: 9px;
      font-weight: 700;
      letter-spacing: 0.06em;
      color: #fb7185;
      padding: 1px 6px;
      border-radius: 999px;
      background: rgba(244, 63, 94, 0.12);
      border: 1px solid rgba(244, 63, 94, 0.4);
    }
    .tooltip-meta {
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: 8px;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: rgba(240, 232, 208, 0.55);
    }
    .tooltip-supertype { color: rgba(232, 197, 71, 0.85); }
    .tooltip-dot { color: rgba(240, 232, 208, 0.3); }
    .tooltip-rarity { font-weight: 600; }

    .tooltip-types {
      display: flex;
      flex-wrap: wrap;
      gap: 3px;
      margin-top: 5px;
    }
    .tooltip-type {
      font-size: 8px;
      font-weight: 500;
      letter-spacing: 0.08em;
      padding: 2px 6px;
      border-radius: 4px;
      background: rgba(255, 255, 255, 0.06);
      color: rgba(240, 232, 208, 0.85);
    }
    .tooltip-type[data-type="Fire"] { background: rgba(248, 113, 113, 0.18); color: #fca5a5; }
    .tooltip-type[data-type="Water"] { background: rgba(96, 165, 250, 0.18); color: #93c5fd; }
    .tooltip-type[data-type="Grass"] { background: rgba(74, 222, 128, 0.18); color: #86efac; }
    .tooltip-type[data-type="Lightning"] { background: rgba(251, 191, 36, 0.18); color: #fcd34d; }
    .tooltip-type[data-type="Psychic"] { background: rgba(192, 132, 252, 0.18); color: #d8b4fe; }
    .tooltip-type[data-type="Fighting"] { background: rgba(249, 115, 22, 0.18); color: #fdba74; }
    .tooltip-type[data-type="Darkness"] { background: rgba(71, 85, 105, 0.35); color: #cbd5e1; }
    .tooltip-type[data-type="Metal"] { background: rgba(148, 163, 184, 0.2); color: #cbd5e1; }
    .tooltip-type[data-type="Fairy"] { background: rgba(244, 114, 182, 0.18); color: #f9a8d4; }
    .tooltip-type[data-type="Dragon"] { background: rgba(167, 139, 250, 0.18); color: #c4b5fd; }
    .tooltip-type[data-type="Colorless"] { background: rgba(229, 231, 235, 0.15); color: #e5e7eb; }

    .card-placeholder {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 8px;
      color: rgba(240, 232, 208, 0.35);
      padding: 12px;
    }

    .card-placeholder svg {
      width: 48px;
      height: 64px;
    }

    .card-placeholder-name {
      font-size: 9px;
      text-align: center;
      color: rgba(240, 232, 208, 0.3);
      line-height: 1.2;
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
    }

    @media (hover: none) {
      .card-item:hover {
        --tilt-x: 0deg;
        --tilt-y: 0deg;
        will-change: auto;
      }

      .card-tooltip {
        display: none;
      }
    }

    /* ── Cartas no obtenidas: escala de grises + estática ── */
    .card-item.not-owned .card-image-wrapper img {
      filter: grayscale(1) brightness(0.55) contrast(1.1);
      box-shadow: 0 14px 20px rgba(0, 0, 0, 0.75);
      transition: filter 0.25s ease, box-shadow 0.25s ease;
    }

    .card-item.not-owned:hover .card-image-wrapper img {
      box-shadow: 0 22px 28px rgba(0, 0, 0, 0.75), 0 0 18px rgba(90, 90, 90, 0.35);
    }

    .not-owned-overlay {
      position: absolute;
      inset: 0;
      border-radius: 5% / 3.6%;
      z-index: 1;
      pointer-events: none;
      opacity: 0.22;
      mix-blend-mode: screen;
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.78' numOctaves='4' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='200' height='200' filter='url(%23n)'/%3E%3C/svg%3E");
      background-size: 160px 160px;
    }

    @media (prefers-reduced-motion: reduce) {
      .card-item {
        --tilt-x: 0deg;
        --tilt-y: 0deg;
        transition: none;
      }
    }

    .card-info {
      padding: 4px 4px 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      background: transparent;
      text-align: center;
    }

    .card-name {
      margin: 0;
      font-size: 11px;
      font-weight: 500;
      color: rgba(240, 232, 208, 0.9);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      line-height: 1.3;
      max-width: 100%;
      letter-spacing: 0.01em;
    }
  `
})
export class CardItemComponent {
  card = input.required<Card>();
  draggable = input(false);
  owned = input(true);
  /** Zero-based position in the grid. Cards with index < 12 load eagerly with high fetchpriority for LCP. */
  index = input(999);
  cardClick = output<Card>();

  imageError = signal(false);
  private pendingTilt:
    | { target: HTMLElement; clientX: number; clientY: number }
    | null = null;
  private tiltRaf = 0;

  rarityKey(): string {
    const r = (this.card().rarity ?? '').toLowerCase();
    if (r.includes('legend') || r.includes('secret')) return 'legendary';
    if (r.includes('ultra') || r.includes('full art')) return 'holo';
    if (r.includes('rare holo') || r.includes('holo')) return 'holo';
    if (r.includes('rare')) return 'rare';
    if (r.includes('uncommon')) return 'uncommon';
    return 'common';
  }

  rarityColor(): string {
    return RARITY_COLORS[this.rarityKey()] ?? RARITY_COLORS['common'];
  }

  rarityGlow(): string {
    return RARITY_GLOWS[this.rarityKey()] ?? RARITY_GLOWS['common'];
  }

  onImageError() {
    this.imageError.set(true);
  }

  onDragStart(event: DragEvent) {
    event.dataTransfer!.effectAllowed = 'copy';
    event.dataTransfer!.setData('cardId', this.card().id);
  }

  onClick() {
    this.cardClick.emit(this.card());
  }

  positionTooltip(event: MouseEvent) {
    const el = event.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();
    const tooltipWidth = 220;
    el.classList.toggle('tooltip-left', rect.right + tooltipWidth > window.innerWidth - 12);
  }

  onPointerMove(event: PointerEvent) {
    if (event.pointerType === 'touch') return;
    this.pendingTilt = {
      target: event.currentTarget as HTMLElement,
      clientX: event.clientX,
      clientY: event.clientY,
    };
    if (this.tiltRaf) return;
    this.tiltRaf = requestAnimationFrame(() => this.applyTilt());
  }

  onPointerLeave(event: PointerEvent) {
    if (event.pointerType === 'touch') return;
    this.pendingTilt = null;
    if (this.tiltRaf) {
      cancelAnimationFrame(this.tiltRaf);
      this.tiltRaf = 0;
    }
    this.resetTilt(event.currentTarget as HTMLElement);
  }

  private applyTilt() {
    this.tiltRaf = 0;
    const pending = this.pendingTilt;
    if (!pending) return;

    const el = pending.target;
    const rect = el.getBoundingClientRect();
    const x = Math.min(Math.max((pending.clientX - rect.left) / rect.width, 0), 1);
    const y = Math.min(Math.max((pending.clientY - rect.top) / rect.height, 0), 1);

    el.style.setProperty('--tilt-x', `${((x - 0.5) * 26).toFixed(2)}deg`);
    el.style.setProperty('--tilt-y', `${((y - 0.5) * -26).toFixed(2)}deg`);
  }

  private resetTilt(el: HTMLElement) {
    el.style.setProperty('--tilt-x', '0deg');
    el.style.setProperty('--tilt-y', '0deg');
  }
}
