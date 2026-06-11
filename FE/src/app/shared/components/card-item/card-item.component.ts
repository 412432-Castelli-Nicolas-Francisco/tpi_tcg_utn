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
      [attr.draggable]="draggable() ? 'true' : null"
      [style.--rarity-color]="rarityColor()"
      [style.--rarity-glow]="rarityGlow()"
      (dragstart)="onDragStart($event)"
      (click)="onClick()"
    >
      <div class="card-rarity-bar"></div>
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
      </div>
      <div class="card-info">
        <h4 class="card-name">{{ card().name }}</h4>
        <span class="card-meta">
          {{ card().supertype }}
          @if (card().rarity) {
            <span class="card-rarity-label" [style.color]="rarityColor()">
              · {{ card().rarity }}
            </span>
          }
        </span>
      </div>
    </div>
  `,
  styles: `
    .card-item {
      display: flex;
      flex-direction: column;
      border-radius: 10px;
      overflow: hidden;
      background: #1a1c2e;
      border: 1px solid rgba(255, 255, 255, 0.08);
      cursor: pointer;
      transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
      will-change: transform;
      max-width: 100%;
    }

    .card-item:hover {
      transform: translateY(-4px);
      border-color: var(--rarity-color);
      box-shadow: 0 8px 32px var(--rarity-glow), 0 2px 8px rgba(0, 0, 0, 0.4);
    }

    .card-item.draggable {
      cursor: grab;
    }

    .card-item.draggable:active {
      cursor: grabbing;
    }

    .card-rarity-bar {
      height: 4px;
      background: var(--rarity-color);
      flex-shrink: 0;
    }

    .card-image-wrapper {
      position: relative;
      width: 100%;
      aspect-ratio: 245 / 342;
      overflow: hidden;
      background: linear-gradient(135deg, #0f1018 0%, #1a1c2e 100%);
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .card-image-wrapper img {
      width: 100%;
      height: 100%;
      object-fit: contain;
      display: block;
    }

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

    .card-info {
      padding: 10px 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 4px;
      background: rgba(0, 0, 0, 0.2);
    }

    .card-name {
      margin: 0;
      font-size: 13px;
      font-weight: 400;
      color: #f0e8d0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      line-height: 1.3;
    }

    .card-meta {
      font-size: 11px;
      color: rgba(240, 232, 208, 0.5);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .card-rarity-label {
      font-weight: 300;
    }
  `
})
export class CardItemComponent {
  card = input.required<Card>();
  draggable = input(false);
  /** Zero-based position in the grid. Cards with index < 12 load eagerly with high fetchpriority for LCP. */
  index = input(999);
  cardClick = output<Card>();

  imageError = signal(false);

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
}
