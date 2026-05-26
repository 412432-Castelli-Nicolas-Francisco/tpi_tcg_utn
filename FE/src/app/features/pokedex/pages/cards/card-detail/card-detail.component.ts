import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  inject,
  signal,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Card, Weakness, Resistance } from '../../../../../shared/models/card.models';
import { CardService } from '../../../../../shared/services/card.service';

const RARITY_COLORS: Record<string, string> = {
  common: '#9ca3af',
  uncommon: '#10b981',
  rare: '#0ea5e9',
  epic: '#a855f7',
  holo: '#c9a227',
  legendary: '#f59e0b',
};
const RARITY_GLOWS: Record<string, string> = {
  common: 'rgba(156,163,175,0.3)',
  uncommon: 'rgba(16,185,129,0.4)',
  rare: 'rgba(14,165,233,0.45)',
  epic: 'rgba(168,85,247,0.5)',
  holo: 'rgba(201,162,39,0.55)',
  legendary: 'rgba(245,158,11,0.7)',
};
const RARITY_LABELS: Record<string, string> = {
  common: 'Common',
  uncommon: 'Uncommon',
  rare: 'Rare',
  epic: 'Epic',
  holo: 'Holo Rare',
  legendary: 'Legendary',
};

@Component({
  selector: 'app-card-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let cardValue = card();
    @let rk = cardValue ? rarityKey(cardValue) : 'common';

    <div
      class="card-spotlight-overlay"
      [class]="'card-spotlight-overlay spotlight-bg-' + rk + (hasCosmos(rk) ? ' has-cosmos' : '')"
      [style.--rarity-color]="rarityColor(rk)"
      [style.--rarity-glow]="rarityGlow(rk)"
      (click)="close.emit()"
      role="dialog"
      aria-modal="true"
      [attr.aria-label]="cardValue ? cardValue.name + ' details' : 'Card details'"
    >
      <button class="spotlight-close" (click)="closePanel($event)" aria-label="Close">x</button>
      @if (hasCosmos(rk)) {
        <div class="spot-rays"></div>
      }

      @if (isLoading()) {
        <div class="spotlight-state" (click)="$event.stopPropagation()">
          <div class="spinner"></div>
          <span>Loading card details...</span>
        </div>
      } @else if (error()) {
        <div class="spotlight-state spotlight-error" (click)="$event.stopPropagation()">
          <strong>{{ error() }}</strong>
          <span>Close this panel and try another card.</span>
        </div>
      } @else if (cardValue) {
        <div class="card-spotlight-stage" (click)="$event.stopPropagation()">
          <div class="spotlight-card-column">
            <div class="spot-eyebrow">* {{ rarityLabel(rk) }}</div>

            <div
              class="spotlight-card"
              [class]="'spotlight-card rarity-' + rk + (hasShimmer(rk) ? ' has-shimmer' : '')"
              (mousemove)="onTiltMove($event)"
              (mouseleave)="onTiltLeave($event)"
            >
              <div class="spot-card-header">
                <div class="spot-card-name">{{ cardValue.name }}</div>
                @if (cardValue.hp) {
                  <div class="spot-card-hp">HP {{ cardValue.hp }}</div>
                }
              </div>
              <div class="spot-card-art">
                <img [src]="cardValue.imageLargeUrl" [alt]="cardValue.name" class="spot-card-img" />
              </div>
              <div class="spot-card-info">
                <div class="spot-card-rarity">* {{ rarityLabel(rk) }}</div>
                <div class="spot-card-set">{{ cardValue.supertype }}</div>
              </div>
            </div>

            <div class="spotlight-caption">Move cursor to tilt · Esc to close</div>
          </div>

          <aside class="spotlight-details-panel">
            <div class="detail-panel-header">
              <div>
                <span class="detail-id">{{ cardValue.id }}</span>
                <h2>{{ cardValue.name }}</h2>
              </div>
              <span class="rarity-badge">{{ rarityLabel(rk) }}</span>
            </div>

            <div class="detail-meta-grid">
              <div class="detail-meta-item">
                <span>Supertype</span>
                <strong>{{ cardValue.supertype }}</strong>
              </div>
              <div class="detail-meta-item">
                <span>Types</span>
                <strong>{{ formatList(cardValue.types) }}</strong>
              </div>
              <div class="detail-meta-item">
                <span>Subtypes</span>
                <strong>{{ formatList(cardValue.subtypes) }}</strong>
              </div>
              <div class="detail-meta-item">
                <span>Evolves From</span>
                <strong>{{ cardValue.evolvesFrom || 'None' }}</strong>
              </div>
              <div class="detail-meta-item">
                <span>Retreat Cost</span>
                <strong>{{ formatList(cardValue.retreatCost) }}</strong>
              </div>
              <div class="detail-meta-item">
                <span>Converted Retreat Cost</span>
                <strong>{{ cardValue.convertedRetreatCost ?? 'None' }}</strong>
              </div>
            </div>

            <section class="detail-section">
              <h3>Attacks</h3>
              @if (cardValue.attacks?.length) {
                <div class="attack-list">
                  @for (attack of cardValue.attacks; track attack.name) {
                    <article class="attack-item">
                      <div class="attack-header">
                        <strong>{{ attack.name }}</strong>
                        @if (attack.damage) {
                          <span>{{ attack.damage }}</span>
                        }
                      </div>
                      <div class="attack-cost">{{ formatList(attack.cost) }}</div>
                      @if (attack.text) {
                        <p>{{ attack.text }}</p>
                      }
                    </article>
                  }
                </div>
              } @else {
                <p class="detail-empty">None</p>
              }
            </section>

            <section class="detail-section">
              <h3>Abilities</h3>
              @if (cardValue.abilities?.length) {
                <div class="ability-list">
                  @for (ability of cardValue.abilities; track ability.name) {
                    <article class="ability-item">
                      <strong>{{ ability.name }}</strong>
                      <span>{{ ability.type }}</span>
                      <p>{{ ability.text }}</p>
                    </article>
                  }
                </div>
              } @else {
                <p class="detail-empty">None</p>
              }
            </section>

            <div class="detail-matchups">
              <section class="detail-section compact">
                <h3>Weaknesses</h3>
                @if (cardValue.weaknesses?.length) {
                  @for (weakness of cardValue.weaknesses; track matchupKey(weakness)) {
                    <div class="matchup-row">
                      <span>{{ weakness.type }}</span>
                      <strong>{{ weakness.value }}</strong>
                    </div>
                  }
                } @else {
                  <p class="detail-empty">None</p>
                }
              </section>

              <section class="detail-section compact">
                <h3>Resistances</h3>
                @if (cardValue.resistances?.length) {
                  @for (resistance of cardValue.resistances; track matchupKey(resistance)) {
                    <div class="matchup-row">
                      <span>{{ resistance.type }}</span>
                      <strong>{{ resistance.value }}</strong>
                    </div>
                  }
                } @else {
                  <p class="detail-empty">None</p>
                }
              </section>
            </div>
          </aside>
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      display: contents;
    }

    .card-spotlight-overlay {
      position: fixed; inset: 0; z-index: 950;
      display: flex; align-items: center; justify-content: center;
      padding: 28px;
      background: radial-gradient(ellipse at center, var(--rarity-bg, rgba(201,162,39,0.15)) 0%, rgba(0,0,0,0.94) 75%);
      backdrop-filter: blur(24px);
      animation: spotIn 0.35s ease both;
      overflow: hidden;
      perspective: 1500px;
    }
    @keyframes spotIn { from { opacity: 0; } to { opacity: 1; } }

    .card-spotlight-overlay::before {
      content: ''; position: absolute; inset: -20%;
      background: radial-gradient(ellipse 40% 50% at 50% 50%, var(--rarity-bg, transparent) 0%, transparent 60%);
      animation: spotAura 6s ease-in-out infinite;
      pointer-events: none;
    }
    @keyframes spotAura {
      0%, 100% { transform: scale(1); opacity: 0.8; }
      50% { transform: scale(1.15); opacity: 1; }
    }

    .card-spotlight-overlay.has-cosmos::after {
      content:''; position:absolute; inset:-50%;
      background:
        radial-gradient(ellipse 30% 40% at 25% 35%, var(--rarity-bg) 0%, transparent 60%),
        radial-gradient(ellipse 35% 35% at 75% 60%, var(--rarity-bg) 0%, transparent 60%);
      animation: cosmosRotate 40s linear infinite;
      pointer-events:none; opacity: 0.6;
    }
    @keyframes cosmosRotate { to { transform: rotate(360deg); } }

    .card-spotlight-stage {
      position: relative;
      display: grid;
      grid-template-columns: minmax(260px, 340px) minmax(360px, 520px);
      align-items: center;
      gap: 34px;
      z-index: 2;
      width: min(100%, 960px);
      max-height: calc(100vh - 56px);
      animation: spotStageIn 0.5s 0.15s ease both;
    }
    @keyframes spotStageIn { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }

    .spotlight-card-column {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 22px;
      min-width: 0;
    }

    .spot-eyebrow {
      font-family: 'Cinzel', serif; font-size: 10px; font-weight: 600;
      letter-spacing: 0.4em; text-transform: uppercase;
      color: var(--rarity-color, rgba(201,162,39,0.7));
    }

    .spotlight-card {
      position: relative;
      width: min(300px, 74vw); height: min(440px, 108vw);
      border-radius: 18px;
      display: flex; flex-direction: column;
      padding: 12px; gap: 8px;
      background: linear-gradient(165deg, #1a1c2e, #0a0a14);
      border: 2.5px solid var(--rarity-color);
      box-shadow:
        0 50px 100px rgba(0,0,0,0.85),
        0 0 100px var(--rarity-glow),
        inset 0 1px 0 rgba(255,255,255,0.06);
      cursor: pointer;
      transform-style: preserve-3d;
      animation: spotCardIn 0.7s cubic-bezier(0.34,1.56,0.64,1) both;
      transition: transform 0.18s ease-out, box-shadow 0.3s;
      will-change: transform;
    }
    @keyframes spotCardIn {
      0% { opacity: 0; transform: perspective(1000px) translateY(80px) scale(0.6) rotateY(-30deg); }
      60% { opacity: 1; }
      100% { opacity: 1; transform: perspective(1000px) translateY(0) scale(1) rotateY(0); }
    }

    .spotlight-card.has-shimmer::before {
      content:''; position: absolute; inset: 0;
      border-radius: 16px;
      background:
        radial-gradient(circle at var(--mx, 50%) var(--my, 50%), rgba(255,255,255,0.35) 0%, transparent 35%),
        linear-gradient(115deg, transparent 30%, rgba(255,255,255,0.18) 45%, var(--rarity-color) 50%, rgba(255,255,255,0.18) 55%, transparent 70%);
      background-size: 100% 100%, 200% auto;
      animation: cardShimmer 3s linear infinite;
      pointer-events: none;
      mix-blend-mode: overlay;
    }
    @keyframes cardShimmer { to { background-position: 0 0, -200% center; } }

    .spotlight-card.rarity-legendary::after {
      content: ''; position: absolute; inset: -2.5px; border-radius: 20px;
      background: conic-gradient(from var(--holo-angle, 0deg),
        #ff0080, #ff8c00, #ffd700, #00ff00, #00ffff, #0080ff, #8000ff, #ff0080);
      mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
      mask-composite: exclude;
      -webkit-mask-composite: xor;
      padding: 2.5px;
      animation: holoSpin 3s linear infinite;
      pointer-events: none;
      z-index: -1;
    }
    @keyframes holoSpin { to { --holo-angle: 360deg; } }

    .spot-card-header {
      display: flex; justify-content: space-between; align-items: flex-start;
    }
    .spot-card-name {
      font-family: 'Cinzel', serif; font-size: 14px; font-weight: 700;
      color: #f0e8d0; max-width: 65%; line-height: 1.2;
    }
    .spot-card-hp {
      font-family: 'Cinzel', serif; font-size: 14px; font-weight: 700;
      color: #10b981;
    }
    .spot-card-art {
      flex: 1; display: flex; align-items: center; justify-content: center;
      border-radius: 10px; overflow: hidden;
      filter: drop-shadow(0 0 20px var(--rarity-color));
    }
    .spot-card-img {
      width: 100%; height: 100%; object-fit: contain;
      animation: cardArtFloat 2.8s ease-in-out infinite;
    }
    @keyframes cardArtFloat {
      0%, 100% { transform: translateY(0); }
      50% { transform: translateY(-6px); }
    }
    .spot-card-info {
      display: flex; justify-content: space-between; align-items: center;
      padding-top: 8px; border-top: 1px solid rgba(255,255,255,0.08);
    }
    .spot-card-rarity {
      font-family: 'Cinzel', serif; font-size: 10px; font-weight: 700;
      letter-spacing: 0.2em; text-transform: uppercase;
      color: var(--rarity-color);
    }
    .spot-card-set {
      font-family: 'Cinzel', serif; font-size: 10px;
      color: rgba(240,232,208,0.4);
    }

    .spotlight-details-panel {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 18px;
      max-height: calc(100vh - 96px);
      overflow: auto;
      padding: 22px;
      border: 1px solid rgba(255,255,255,0.12);
      border-left: 2px solid var(--rarity-color);
      border-radius: 8px;
      background:
        linear-gradient(180deg, rgba(255,255,255,0.06), rgba(255,255,255,0.025)),
        rgba(5,7,14,0.78);
      box-shadow:
        0 40px 80px rgba(0,0,0,0.55),
        0 0 48px rgba(0,0,0,0.32),
        inset 0 1px 0 rgba(255,255,255,0.06);
      backdrop-filter: blur(14px);
    }

    .spotlight-details-panel::-webkit-scrollbar {
      width: 4px;
    }
    .spotlight-details-panel::-webkit-scrollbar-thumb {
      background: var(--rarity-color);
      border-radius: 999px;
    }

    .detail-panel-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
      padding-bottom: 14px;
      border-bottom: 1px solid rgba(255,255,255,0.09);
    }
    .detail-panel-header h2 {
      margin: 3px 0 0;
      color: #f0e8d0;
      font-family: 'Cinzel', serif;
      font-size: 22px;
      line-height: 1.15;
    }
    .detail-id {
      color: rgba(240,232,208,0.42);
      font-size: 11px;
      letter-spacing: 0.18em;
      text-transform: uppercase;
    }
    .rarity-badge {
      flex-shrink: 0;
      padding: 6px 10px;
      border: 1px solid color-mix(in srgb, var(--rarity-color), white 18%);
      border-radius: 999px;
      background: color-mix(in srgb, var(--rarity-color), transparent 84%);
      color: var(--rarity-color);
      font-family: 'Cinzel', serif;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
    }

    .detail-meta-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
    .detail-meta-item {
      min-width: 0;
      padding: 10px;
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 8px;
      background: rgba(255,255,255,0.035);
    }
    .detail-meta-item span {
      display: block;
      margin-bottom: 4px;
      color: rgba(240,232,208,0.42);
      font-size: 10px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
    }
    .detail-meta-item strong {
      color: rgba(240,232,208,0.86);
      font-size: 13px;
      line-height: 1.35;
      overflow-wrap: anywhere;
    }

    .detail-section {
      display: flex;
      flex-direction: column;
      gap: 9px;
    }
    .detail-section h3 {
      margin: 0;
      color: var(--rarity-color);
      font-family: 'Cinzel', serif;
      font-size: 12px;
      letter-spacing: 0.18em;
      text-transform: uppercase;
    }

    .attack-list,
    .ability-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .attack-item,
    .ability-item {
      padding: 12px;
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 8px;
      background: rgba(0,0,0,0.2);
    }
    .attack-header {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
    }
    .attack-header strong,
    .ability-item strong {
      color: #f0e8d0;
      font-size: 14px;
    }
    .attack-header span {
      color: var(--rarity-color);
      font-family: 'Cinzel', serif;
      font-size: 14px;
      font-weight: 700;
    }
    .attack-cost,
    .ability-item span {
      margin-top: 4px;
      color: rgba(240,232,208,0.5);
      font-size: 11px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    .attack-item p,
    .ability-item p {
      margin: 8px 0 0;
      color: rgba(240,232,208,0.68);
      font-size: 13px;
      line-height: 1.45;
    }

    .detail-matchups {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }
    .detail-section.compact {
      padding: 12px;
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 8px;
      background: rgba(255,255,255,0.03);
    }
    .matchup-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      color: rgba(240,232,208,0.7);
      font-size: 13px;
    }
    .matchup-row strong {
      color: var(--rarity-color);
      font-family: 'Cinzel', serif;
      font-size: 13px;
    }
    .detail-empty {
      margin: 0;
      color: rgba(240,232,208,0.38);
      font-size: 13px;
    }

    .spotlight-caption {
      font-family: 'Cinzel', serif; font-size: 9px;
      letter-spacing: 0.25em; text-transform: uppercase;
      color: rgba(240,232,208,0.3);
      animation: ctaPulse 1.6s ease-in-out infinite;
      text-align: center;
    }
    @keyframes ctaPulse { 0%,100%{opacity:.4} 50%{opacity:1} }

    .spotlight-close {
      position: absolute; top: 24px; right: 24px;
      width: 42px; height: 42px;
      border-radius: 50%;
      border: 1px solid rgba(255,255,255,0.15);
      background: rgba(0,0,0,0.55);
      color: rgba(255,255,255,0.75);
      cursor: pointer; font-size: 18px;
      display: flex; align-items: center; justify-content: center;
      transition: all 0.2s; z-index: 20;
      backdrop-filter: blur(8px);
    }
    .spotlight-close:hover { border-color: rgba(244,63,94,0.5); color: #f43f5e; background: rgba(244,63,94,0.1); }

    .spotlight-state {
      position: relative;
      z-index: 2;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 16px;
      min-width: min(420px, calc(100vw - 48px));
      min-height: 220px;
      padding: 26px;
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 8px;
      background: rgba(5,7,14,0.78);
      color: rgba(240,232,208,0.68);
      backdrop-filter: blur(14px);
      text-align: center;
    }
    .spotlight-error strong {
      color: #f43f5e;
      font-family: 'Cinzel', serif;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    .spinner {
      width: 40px;
      height: 40px;
      border: 3px solid rgba(201,162,39,0.2);
      border-top-color: rgba(201,162,39,0.8);
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    .spotlight-bg-common    { --rarity-bg: rgba(107,114,128,0.15); }
    .spotlight-bg-uncommon  { --rarity-bg: rgba(16,185,129,0.20); }
    .spotlight-bg-rare      { --rarity-bg: rgba(14,165,233,0.22); }
    .spotlight-bg-epic      { --rarity-bg: rgba(168,85,247,0.25); }
    .spotlight-bg-holo      { --rarity-bg: rgba(201,162,39,0.28); }
    .spotlight-bg-legendary { --rarity-bg: rgba(245,158,11,0.32); }

    .spot-rays {
      position: absolute; top: 50%; left: 50%;
      width: 800px; height: 800px;
      transform: translate(-50%, -50%);
      pointer-events: none;
      background: repeating-conic-gradient(
        rgba(255,255,255,0.03) 0deg 10deg,
        transparent 10deg 20deg
      );
      animation: raysRotate 30s linear infinite;
    }
    @keyframes raysRotate { to { transform: translate(-50%, -50%) rotate(360deg); } }

    @media (max-width: 820px) {
      .card-spotlight-overlay {
        align-items: flex-start;
        justify-content: center;
        padding: 72px 16px 20px;
        overflow-y: auto;
      }

      .card-spotlight-stage {
        grid-template-columns: minmax(0, 1fr);
        gap: 22px;
        width: 100%;
        max-height: none;
      }

      .spotlight-details-panel {
        max-height: none;
        width: 100%;
      }
    }

    @media (max-width: 520px) {
      .detail-meta-grid,
      .detail-matchups {
        grid-template-columns: 1fr;
      }

      .detail-panel-header {
        flex-direction: column;
      }

      .spotlight-card {
        width: min(250px, 78vw);
        height: min(368px, 115vw);
      }
    }
  `,
})
export class CardDetailComponent implements OnChanges {
  private readonly cardService = inject(CardService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly elRef = inject(ElementRef);

  @Input({ required: true }) cardId!: string;
  @Output() close = new EventEmitter<void>();

  card = signal<Card | null>(null);
  isLoading = signal(false);
  error = signal('');

  ngOnChanges(changes: SimpleChanges) {
    if (changes['cardId'] && this.cardId) {
      this.loadCard(this.cardId);
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey() {
    this.close.emit();
  }

  closePanel(event: Event) {
    event.stopPropagation();
    this.close.emit();
  }

  loadCard(cardId: string) {
    this.isLoading.set(true);
    this.error.set('');
    this.card.set(null);

    this.cardService.getCardById(cardId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: card => {
        this.card.set(card);
        this.isLoading.set(false);
      },
      error: error => {
        this.error.set(this.errorMessage(error));
        this.isLoading.set(false);
      },
    });
  }

  rarityKey(card: Card): string {
    const r = (card.rarity ?? '').toLowerCase();
    if (r.includes('legend') || r.includes('secret')) return 'legendary';
    if (r.includes('ultra') || r.includes('full art')) return 'holo';
    if (r.includes('rare holo') || r.includes('holo')) return 'holo';
    if (r.includes('rare')) return 'rare';
    if (r.includes('uncommon')) return 'uncommon';
    return 'common';
  }

  rarityColor(rk: string): string { return RARITY_COLORS[rk] ?? RARITY_COLORS['common']; }
  rarityGlow(rk: string): string  { return RARITY_GLOWS[rk]  ?? RARITY_GLOWS['common']; }
  rarityLabel(rk: string): string { return RARITY_LABELS[rk] ?? 'Common'; }
  hasShimmer(rk: string): boolean { return ['rare','epic','holo','legendary'].includes(rk); }
  hasCosmos(rk: string): boolean  { return ['epic','holo','legendary'].includes(rk); }

  formatList(values?: string[]): string {
    return values?.length ? values.join(', ') : 'None';
  }

  matchupKey(matchup: Weakness | Resistance): string {
    return `${matchup.type}:${matchup.value}`;
  }

  onTiltMove(event: MouseEvent) {
    const el = event.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    el.style.transform = `perspective(1000px) rotateX(${(py - 0.5) * -16}deg) rotateY(${(px - 0.5) * 18}deg)`;
    el.style.setProperty('--mx', (px * 100) + '%');
    el.style.setProperty('--my', (py * 100) + '%');
  }

  onTiltLeave(event?: MouseEvent) {
    const el = event ? (event.currentTarget as HTMLElement)
      : this.elRef.nativeElement.querySelector('.spotlight-card');
    if (!el) return;
    el.style.transform = 'perspective(1000px) rotateX(0) rotateY(0)';
    el.style.setProperty('--mx', '50%');
    el.style.setProperty('--my', '50%');
  }

  private errorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse && error.status === 404) {
      return 'Card not found';
    }
    return 'Unable to load card details';
  }
}
