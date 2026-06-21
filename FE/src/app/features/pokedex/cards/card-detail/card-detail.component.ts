import {
  AfterViewInit,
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
  effect,
  inject,
  signal,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '@ngx-translate/core';
import { Card, Weakness, Resistance } from '../../../../shared/models/card.models';
import { AnimationService } from '../../../../core/services/animation.service';
import { CardService } from '../../../../shared/services/card.service';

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
  imports: [TranslatePipe],
  template: `
    @let cardValue = card();
    @let rk = cardValue ? rarityKey(cardValue) : 'common';

    <div
      class="card-spotlight-overlay"
      [class]="'card-spotlight-overlay spotlight-bg-' + rk + (hasCosmos(rk) ? ' has-cosmos' : '')"
      [class.match-detail-overlay]="displayMode === 'match'"
      [style.--rarity-color]="rarityColor(rk)"
      [style.--rarity-glow]="rarityGlow(rk)"
      (click)="close.emit()"
      role="dialog"
      aria-modal="true"
      [attr.aria-label]="(cardValue ? cardValue.name + ' ' : '') + ('POKEDEX.DETAIL.CARD_DETAILS' | translate)"
    >
      <button class="spotlight-close" (click)="closePanel($event)" [attr.aria-label]="'COMMON.CLOSE' | translate">x</button>
      @if (hasCosmos(rk) && displayMode !== 'match') {
        <div class="spot-rays"></div>
      }

      @if (isLoading()) {
        <div class="spotlight-state" (click)="$event.stopPropagation()">
          <img class="codemon-spinner" src="assets/codemon-loader.svg" alt="Loading">
          <span>{{ 'POKEDEX.DETAIL.LOADING' | translate }}</span>
        </div>
      } @else if (error()) {
        <div class="spotlight-state spotlight-error" (click)="$event.stopPropagation()">
          <strong>{{ error() }}</strong>
          <span>{{ 'POKEDEX.DETAIL.ERROR_HINT' | translate }}</span>
        </div>
      } @else if (cardValue) {
        @if (displayMode === 'match') {
          <div class="match-detail-stage" (click)="$event.stopPropagation()">
            <div class="match-card-shell">
              <img [src]="cardValue.imageLargeUrl" [alt]="cardValue.name" class="match-card-img" />
            </div>

            <aside class="match-detail-panel" [attr.aria-label]="'POKEDEX.DETAIL.SPECS' | translate">
              <header class="match-detail-header">
                <h2>{{ cardValue.name }}</h2>
                <div class="match-detail-tags">
                  <span>{{ cardValue.supertype }}</span>
                  <span>{{ rarityLabel(rk) }}</span>
                  @if (cardValue.number) {
                    <span>#{{ cardValue.number }}</span>
                  }
                </div>
              </header>

              <section class="match-spec-grid" [attr.aria-label]="'POKEDEX.DETAIL.SPECS' | translate">
                @if (cardValue.number) {
                  <div class="match-spec">
                    <span>{{ 'POKEDEX.DETAIL.NUMBER' | translate }}</span>
                    <strong>{{ cardValue.number }}</strong>
                  </div>
                }
                @if (cardValue.hp) {
                  <div class="match-spec">
                    <span>{{ 'POKEDEX.DETAIL.HP' | translate }}</span>
                    <strong>{{ cardValue.hp }}</strong>
                  </div>
                }
                <div class="match-spec">
                  <span>{{ 'POKEDEX.DETAIL.TYPES' | translate }}</span>
                  <strong>{{ formatList(cardValue.types) }}</strong>
                </div>
                <div class="match-spec">
                  <span>{{ 'POKEDEX.DETAIL.SUBTYPES' | translate }}</span>
                  <strong>{{ formatList(cardValue.subtypes) }}</strong>
                </div>
                <div class="match-spec">
                  <span>{{ 'POKEDEX.DETAIL.EVOLVES_FROM' | translate }}</span>
                  @if (cardValue.evolvesFrom) {
                    <strong>{{ cardValue.evolvesFrom }}</strong>
                  } @else {
                    <p class="match-empty">{{ 'COMMON.NONE' | translate }}</p>
                  }
                </div>
                <div class="match-spec">
                  <span>{{ 'POKEDEX.DETAIL.RETREAT' | translate }}</span>
                  <strong>{{ formatList(cardValue.retreatCost) }}</strong>
                </div>
                <div class="match-spec">
                  <span>{{ 'POKEDEX.DETAIL.RETREAT_VALUE' | translate }}</span>
                  @if (cardValue.convertedRetreatCost != null) {
                    <strong>{{ cardValue.convertedRetreatCost }}</strong>
                  } @else {
                    <p class="match-empty">{{ 'COMMON.NONE' | translate }}</p>
                  }
                </div>
                @if (cardValue.energyProfile; as energy) {
                  <div class="match-spec match-spec--wide">
                    <span>{{ 'POKEDEX.DETAIL.ENERGY' | translate }}</span>
                    <strong>{{ energy.kind }} · {{ formatList(energy.provides) }} · {{ energy.units }} unit(s)</strong>
                  </div>
                  <div class="match-spec match-spec--wide">
                    <span>{{ 'POKEDEX.DETAIL.ENERGY_RULES' | translate }}</span>
                    <strong>Any target: {{ yesNo(energy.attachToAny) }} · Any type: {{ yesNo(energy.providesAny) }} · Attach damage: {{ energy.onAttachDamage }}</strong>
                  </div>
                }
                @if (cardValue.artist) {
                  <div class="match-spec match-spec--wide">
                    <span>{{ 'POKEDEX.DETAIL.ARTIST' | translate }}</span>
                    <strong>{{ cardValue.artist }}</strong>
                  </div>
                }
                @if (cardValue.nationalPokedexNumbers?.length) {
                  <div class="match-spec match-spec--wide">
                    <span>{{ 'POKEDEX.DETAIL.NATIONAL_POKEDEX' | translate }}</span>
                    <strong>{{ formatNumberList(cardValue.nationalPokedexNumbers) }}</strong>
                  </div>
                }
              </section>

              @if (cardValue.rules?.length) {
                <section class="match-detail-section">
                  <h3>{{ 'POKEDEX.DETAIL.RULES' | translate }}</h3>
                  @for (rule of cardValue.rules; track rule) {
                    <p class="match-copy">{{ rule }}</p>
                  }
                </section>
              }

              @if (cardValue.flavorText) {
                <section class="match-detail-section">
                  <h3>{{ 'POKEDEX.DETAIL.DESCRIPTION' | translate }}</h3>
                  <p class="match-copy">{{ cardValue.flavorText }}</p>
                </section>
              }

              <section class="match-detail-section">
                <h3>{{ 'POKEDEX.DETAIL.ABILITIES' | translate }}</h3>
                @if (cardValue.abilities?.length) {
                  @for (ability of cardValue.abilities; track ability.name) {
                    <article class="match-rule">
                      <div>
                        <strong>{{ ability.name }}</strong>
                        <span>{{ ability.type }}</span>
                      </div>
                      <p>{{ ability.text }}</p>
                    </article>
                  }
                } @else {
                  <p class="match-empty">{{ 'COMMON.NONE' | translate }}</p>
                }
              </section>

              <section class="match-detail-section">
                <h3>{{ 'POKEDEX.DETAIL.ATTACKS' | translate }}</h3>
                @if (cardValue.attacks?.length) {
                  @for (attack of cardValue.attacks; track attack.name) {
                    <article class="match-rule">
                      <div>
                        <strong>{{ attack.name }}</strong>
                        @if (attack.damage) {
                          <span>{{ attack.damage }}</span>
                        }
                      </div>
                      <small>{{ formatList(attack.cost) }} · {{ attack.convertedEnergyCost }} energy</small>
                      @if (attack.text) {
                        <p>{{ attack.text }}</p>
                      }
                    </article>
                  }
                } @else {
                  <p class="match-empty">{{ 'COMMON.NONE' | translate }}</p>
                }
              </section>

              <section class="match-matchups">
                <div>
                  <h3>{{ 'POKEDEX.DETAIL.WEAKNESSES' | translate }}</h3>
                  @if (cardValue.weaknesses?.length) {
                    @for (weakness of cardValue.weaknesses; track matchupKey(weakness)) {
                      <p><span>{{ weakness.type }}</span><strong>{{ weakness.value }}</strong></p>
                    }
                  } @else {
                    <p class="match-empty">{{ 'COMMON.NONE' | translate }}</p>
                  }
                </div>
                <div>
                  <h3>{{ 'POKEDEX.DETAIL.RESISTANCES' | translate }}</h3>
                  @if (cardValue.resistances?.length) {
                    @for (resistance of cardValue.resistances; track matchupKey(resistance)) {
                      <p><span>{{ resistance.type }}</span><strong>{{ resistance.value }}</strong></p>
                    }
                  } @else {
                    <p class="match-empty">{{ 'COMMON.NONE' | translate }}</p>
                  }
                </div>
              </section>

              @if (legalitiesEntries(cardValue.legalities).length) {
                <section class="match-detail-section">
                  <h3>{{ 'POKEDEX.DETAIL.LEGALITIES' | translate }}</h3>
                  <div class="match-legalities">
                    @for (entry of legalitiesEntries(cardValue.legalities); track entry.key) {
                      <p><span>{{ entry.key }}</span><strong>{{ entry.value }}</strong></p>
                    }
                  </div>
                </section>
              }
            </aside>
          </div>
        } @else {
        @if (displayMode === 'collection') {
          <div class="rarity-pulse" [style.--rarity-color]="rarityColor(rk)"></div>
        }
        <div class="card-spotlight-stage" (click)="$event.stopPropagation()">
          <div class="spotlight-card-column">
            <div class="spot-eyebrow">* {{ rarityLabel(rk) }}</div>

            @if (isHoloEX(cardValue)) {
              <div class="spot-card-tilt-wrap">
                <div class="card holo-card"
                     data-rarity="rare holo v"
                     data-subtypes="ex"
                     data-supertype="pokémon"
                     #holoCardEl>
                  <div class="card__translater">
                    <div class="card__rotator"
                         (pointermove)="onHoloPointerMove($event, holoCardEl)"
                         (pointerleave)="onHoloPointerLeave(holoCardEl)">
                      <img class="card__front" [src]="cardValue.imageLargeUrl" [alt]="cardValue.name" draggable="false" />
                      <div class="card__shine"></div>
                      <div class="card__glare"></div>
                    </div>
                  </div>
                </div>
              </div>
            } @else {
              <div
                class="spot-card-tilt-wrap"
                (mousemove)="onTiltMove($event)"
                (mouseleave)="onTiltLeave($event)"
              >
                <img
                  [src]="cardValue.imageLargeUrl"
                  [alt]="cardValue.name"
                  [class]="'spot-card-img-bare rarity-' + rk + (hasShimmer(rk) ? ' has-shimmer' : '')"
                  [style.--rarity-color]="rarityColor(rk)"
                  [style.--rarity-glow]="rarityGlow(rk)"
                  draggable="false"
                />
              </div>
            }

            <div class="spotlight-caption">
              @if (collectionCount) {
                <span class="collection-count-badge">x{{ collectionCount }}</span>
              } @else {
                {{ 'POKEDEX.DETAIL.CAPTION' | translate }}
              }
            </div>
          </div>

          <aside class="spotlight-details-panel">
            <div class="detail-panel-header">
              <div>
                <h2>{{ cardValue.name }}</h2>
                @if (cardValue.number) {
                  <span class="detail-number">
                    {{ 'POKEDEX.DETAIL.NUMBER' | translate }} #{{ cardValue.number }}
                  </span>
                }
              </div>
              <span class="rarity-badge">{{ rarityLabel(rk) }}</span>
            </div>

            <div class="detail-meta-grid">
              @if (cardValue.hp) {
                <div class="detail-meta-item">
                  <span>{{ 'POKEDEX.DETAIL.HP' | translate }}</span>
                  <strong>{{ cardValue.hp }}</strong>
                </div>
              }
              <div class="detail-meta-item">
                <span>{{ 'POKEDEX.DETAIL.SUPERTYPE' | translate }}</span>
                <strong>{{ cardValue.supertype }}</strong>
              </div>
              <div class="detail-meta-item">
                <span>{{ 'POKEDEX.DETAIL.TYPES' | translate }}</span>
                <strong>{{ formatList(cardValue.types) }}</strong>
              </div>
              <div class="detail-meta-item">
                <span>{{ 'POKEDEX.DETAIL.SUBTYPES' | translate }}</span>
                <strong>{{ formatList(cardValue.subtypes) }}</strong>
              </div>
              <div class="detail-meta-item">
                <span>{{ 'POKEDEX.DETAIL.EVOLVES_FROM' | translate }}</span>
                @if (cardValue.evolvesFrom) {
                  <strong>{{ cardValue.evolvesFrom }}</strong>
                } @else {
                  <strong>{{ 'COMMON.NONE' | translate }}</strong>
                }
              </div>
              <div class="detail-meta-item">
                <span>{{ 'POKEDEX.DETAIL.RETREAT_COST' | translate }}</span>
                <strong>{{ formatList(cardValue.retreatCost) }}</strong>
              </div>
              <div class="detail-meta-item">
                <span>{{ 'POKEDEX.DETAIL.CONVERTED_RETREAT' | translate }}</span>
                @if (cardValue.convertedRetreatCost != null) {
                  <strong>{{ cardValue.convertedRetreatCost }}</strong>
                } @else {
                  <strong>{{ 'COMMON.NONE' | translate }}</strong>
                }
              </div>
            </div>

            <div class="detail-content-grid">
              <section class="detail-section">
                <h3>{{ 'POKEDEX.DETAIL.ATTACKS' | translate }}</h3>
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
                  <p class="detail-empty">{{ 'COMMON.NONE' | translate }}</p>
                }
              </section>

              <section class="detail-section">
                <h3>{{ 'POKEDEX.DETAIL.ABILITIES' | translate }}</h3>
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
                  <p class="detail-empty">{{ 'COMMON.NONE' | translate }}</p>
                }
              </section>

              <div class="detail-matchups">
                <section class="detail-section compact">
                  <h3>{{ 'POKEDEX.DETAIL.WEAKNESSES' | translate }}</h3>
                  @if (cardValue.weaknesses?.length) {
                    @for (weakness of cardValue.weaknesses; track matchupKey(weakness)) {
                      <div class="matchup-row">
                        <span>{{ weakness.type }}</span>
                        <strong>{{ weakness.value }}</strong>
                      </div>
                    }
                  } @else {
                    <p class="detail-empty">{{ 'COMMON.NONE' | translate }}</p>
                  }
                </section>

                <section class="detail-section compact">
                  <h3>{{ 'POKEDEX.DETAIL.RESISTANCES' | translate }}</h3>
                  @if (cardValue.resistances?.length) {
                    @for (resistance of cardValue.resistances; track matchupKey(resistance)) {
                      <div class="matchup-row">
                        <span>{{ resistance.type }}</span>
                        <strong>{{ resistance.value }}</strong>
                      </div>
                    }
                  } @else {
                    <p class="detail-empty">{{ 'COMMON.NONE' | translate }}</p>
                  }
                </section>
              </div>
            </div>
          </aside>
        </div>
        }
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

    .card-spotlight-overlay.match-detail-overlay {
      padding: 24px;
      background: rgba(5, 9, 18, 0.46);
      backdrop-filter: blur(15px) saturate(0.88);
      animation: matchOverlayIn 0.18s ease-out both;
      perspective: none;
    }
    @keyframes matchOverlayIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }

    .card-spotlight-overlay::before {
      content: ''; position: absolute; inset: -20%;
      background: radial-gradient(ellipse 40% 50% at 50% 50%, var(--rarity-bg, transparent) 0%, transparent 60%);
      animation: spotAura 6s ease-in-out infinite;
      pointer-events: none;
    }
    .card-spotlight-overlay.match-detail-overlay::before,
    .card-spotlight-overlay.match-detail-overlay::after {
      display: none;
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
      grid-template-columns: minmax(240px, 300px) minmax(520px, 640px);
      align-items: center;
      gap: 28px;
      z-index: 2;
      width: min(100%, 1000px);
      max-height: calc(100vh - 56px);
      animation: spotStageIn 0.5s 0.15s ease both;
    }
    @keyframes spotStageIn { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }

    .match-detail-stage {
      position: relative;
      z-index: 2;
      display: grid;
      grid-template-columns: minmax(220px, 1fr) auto minmax(260px, 1fr);
      align-items: center;
      gap: 22px;
      width: min(100%, 1180px);
      min-height: min(760px, calc(100vh - 56px));
    }
    .match-card-shell {
      grid-column: 2;
      display: flex;
      align-items: center;
      justify-content: center;
      animation: matchCardZoomIn 0.32s cubic-bezier(.18,.88,.22,1) both;
      transform-origin: center center;
      will-change: transform, opacity;
    }
    @keyframes matchCardZoomIn {
      from {
        opacity: 0;
        transform: translateY(28px) scale(.62);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }
    .match-card-img {
      display: block;
      width: min(360px, 31vw, calc((100vh - 72px) * .714));
      max-height: calc(100vh - 72px);
      object-fit: contain;
      border-radius: 12px;
      box-shadow:
        0 28px 70px rgba(0,0,0,.72),
        0 0 0 1px rgba(255,255,255,.12);
    }
    .match-detail-panel {
      grid-column: 3;
      justify-self: start;
      width: min(390px, calc(100vw - 760px));
      min-width: 292px;
      max-height: calc(100vh - 86px);
      overflow: auto;
      padding: 18px;
      border: 1px solid rgba(226, 232, 240, .16);
      border-radius: 8px;
      background: rgba(7, 12, 22, .82);
      box-shadow: 0 20px 60px rgba(0,0,0,.42);
      color: rgba(248, 250, 252, .82);
      animation: matchPanelIn .24s .08s ease-out both;
      scrollbar-width: thin;
      scrollbar-color: rgba(148, 163, 184, .55) transparent;
    }
    @keyframes matchPanelIn {
      from {
        opacity: 0;
        transform: translateX(-8px);
      }
      to {
        opacity: 1;
        transform: translateX(0);
      }
    }
    .match-detail-panel::-webkit-scrollbar {
      width: 5px;
    }
    .match-detail-panel::-webkit-scrollbar-thumb {
      background: rgba(148, 163, 184, .55);
      border-radius: 999px;
    }
    .match-detail-header {
      padding-bottom: 14px;
      border-bottom: 1px solid rgba(226, 232, 240, .12);
    }
    .match-detail-id {
      display: block;
      margin-bottom: 5px;
      color: rgba(148, 163, 184, .8);
      font-size: 10px;
      font-weight: 500;
      letter-spacing: .14em;
      text-transform: uppercase;
    }
    .match-detail-header h2 {
      margin: 0;
      color: #f8fafc;
      font-size: 22px;
      line-height: 1.1;
      letter-spacing: 0;
    }
    .match-detail-tags {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 10px;
    }
    .match-detail-tags span {
      padding: 4px 7px;
      border: 1px solid rgba(226, 232, 240, .14);
      border-radius: 5px;
      color: rgba(226, 232, 240, .76);
      background: rgba(255,255,255,.035);
      font-size: 11px;
      font-weight: 500;
    }
    .match-spec-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
      margin-top: 14px;
    }
    .match-spec {
      min-width: 0;
      padding: 8px;
      border: 1px solid rgba(226, 232, 240, .1);
      border-radius: 6px;
      background: rgba(255,255,255,.028);
    }
    .match-spec--wide {
      grid-column: 1 / -1;
    }
    .match-spec span,
    .match-detail-section h3,
    .match-matchups h3 {
      display: block;
      margin: 0 0 4px;
      color: rgba(148, 163, 184, .88);
      font-size: 10px;
      font-weight: 600;
      letter-spacing: .12em;
      text-transform: uppercase;
    }
    .match-spec strong {
      color: rgba(248, 250, 252, .9);
      font-size: 12px;
      line-height: 1.3;
      overflow-wrap: anywhere;
    }
    .match-detail-section {
      margin-top: 16px;
    }
    .match-rule {
      padding: 10px 0;
      border-top: 1px solid rgba(226, 232, 240, .1);
    }
    .match-rule:first-of-type {
      border-top: 0;
      padding-top: 2px;
    }
    .match-rule div,
    .match-matchups p {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
      margin: 0;
    }
    .match-rule strong {
      color: #f8fafc;
      font-size: 13px;
      line-height: 1.25;
    }
    .match-rule span,
    .match-matchups strong {
      color: rgba(248, 250, 252, .86);
      font-size: 12px;
      font-weight: 600;
      white-space: nowrap;
    }
    .match-rule small {
      display: block;
      margin-top: 4px;
      color: rgba(148, 163, 184, .82);
      font-size: 11px;
      line-height: 1.35;
    }
    .match-rule p {
      margin: 7px 0 0;
      color: rgba(226, 232, 240, .78);
      font-size: 12px;
      line-height: 1.45;
    }
    .match-copy {
      margin: 7px 0 0;
      padding-top: 7px;
      border-top: 1px solid rgba(226, 232, 240, .1);
      color: rgba(226, 232, 240, .8);
      font-size: 12px;
      line-height: 1.5;
    }
    .match-matchups {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
      margin-top: 16px;
      padding-top: 14px;
      border-top: 1px solid rgba(226, 232, 240, .12);
    }
    .match-matchups p {
      padding: 4px 0;
      color: rgba(226, 232, 240, .72);
      font-size: 12px;
    }
    .match-legalities {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 6px;
    }
    .match-legalities p {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 8px;
      margin: 0;
      padding: 6px 8px;
      border: 1px solid rgba(226, 232, 240, .1);
      border-radius: 5px;
      color: rgba(226, 232, 240, .72);
      font-size: 11px;
      text-transform: capitalize;
    }
    .match-legalities strong {
      color: rgba(248, 250, 252, .9);
      font-size: 11px;
      text-transform: uppercase;
    }
    .match-empty {
      margin: 0;
      color: rgba(148, 163, 184, .62);
      font-size: 12px;
    }

    .spotlight-card-column {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
      min-width: 0;
    }

    .spot-eyebrow {
      font-family: var(--font-family-base); font-size: 10px; font-weight: 400;
      letter-spacing: 0.4em; text-transform: uppercase;
      color: var(--rarity-color, rgba(201,162,39,0.7));
    }

    .spot-card-tilt-wrap {
      --float-offset: 0px;
      transform: translateY(var(--float-offset));
      transition: transform 0.3s ease-out;
      will-change: transform;
      transform-style: preserve-3d;
    }

    .spot-card-tilt-wrap.tilting {
      transition: none;
    }

    .spot-card-img-bare {
      position: relative;
      display: block;
      width: min(280px, 68vw, calc((100dvh - 116px) * .716));
      border-radius: 18px;
      box-shadow:
        0 50px 100px rgba(0,0,0,0.85),
        0 0 100px var(--rarity-glow),
        inset 0 1px 0 rgba(255,255,255,0.06);
      cursor: pointer;
      opacity: 1;
      --mx: 50%;
      --my: 50%;
      transition: box-shadow 0.3s, --mx 0.3s ease-out, --my 0.3s ease-out;
    }

    .spot-card-img-bare.has-shimmer::before {
      content:''; position: absolute; inset: 0;
      border-radius: 18px;
      background:
        radial-gradient(circle at var(--mx, 50%) var(--my, 50%), rgba(255,255,255,0.35) 0%, transparent 35%),
        linear-gradient(115deg, transparent 30%, rgba(255,255,255,0.18) 45%, var(--rarity-color) 50%, rgba(255,255,255,0.18) 55%, transparent 70%);
      background-size: 100% 100%, 200% auto;
      animation: cardShimmer 3s linear infinite;
      pointer-events: none;
      mix-blend-mode: overlay;
    }
    @keyframes cardShimmer { to { background-position: 0 0, -200% center; } }

    .spot-card-img-bare.rarity-legendary::after {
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

    .spotlight-details-panel {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 14px;
      width: 100%;
      padding: 18px;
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

    .detail-panel-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
      padding-bottom: 10px;
      border-bottom: 1px solid rgba(255,255,255,0.09);
    }
    .detail-panel-header h2 {
      margin: 0;
      color: #f0e8d0;
      font-family: var(--font-family-base);
      font-size: 22px;
      line-height: 1.15;
    }
    .detail-number {
      display: block;
      margin-top: 5px;
      color: rgba(240,232,208,0.42);
      font-size: 10px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
    }
    .rarity-badge {
      flex-shrink: 0;
      padding: 6px 10px;
      border: 1px solid color-mix(in srgb, var(--rarity-color), white 18%);
      border-radius: 999px;
      background: color-mix(in srgb, var(--rarity-color), transparent 84%);
      color: var(--rarity-color);
      font-family: var(--font-family-base);
      font-size: 10px;
      font-weight: 500;
      letter-spacing: 0.12em;
      text-transform: uppercase;
    }

    .detail-meta-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
    }
    .detail-meta-item {
      min-width: 0;
      padding: 8px 9px;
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
      gap: 7px;
    }
    .detail-section h3 {
      margin: 0;
      color: var(--rarity-color);
      font-family: var(--font-family-base);
      font-size: 12px;
      letter-spacing: 0.18em;
      text-transform: uppercase;
    }

    .detail-content-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      align-items: start;
      gap: 14px;
    }

    .attack-list,
    .ability-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .attack-item,
    .ability-item {
      padding: 9px 10px;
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
      font-size: 13px;
    }
    .attack-header span {
      color: var(--rarity-color);
      font-family: var(--font-family-base);
      font-size: 14px;
      font-weight: 500;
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
      margin: 6px 0 0;
      color: rgba(240,232,208,0.68);
      font-size: 12px;
      line-height: 1.4;
    }

    .detail-matchups {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      grid-column: 1 / -1;
      gap: 8px;
    }
    .detail-section.compact {
      padding: 9px 10px;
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
      font-family: var(--font-family-base);
      font-size: 13px;
    }
    .detail-empty {
      margin: 0;
      color: rgba(240,232,208,0.38);
      font-size: 13px;
    }

    .spotlight-caption {
      font-family: var(--font-family-base); font-size: 9px;
      letter-spacing: 0.25em; text-transform: uppercase;
      color: rgba(240,232,208,0.3);
      animation: ctaPulse 1.6s ease-in-out infinite;
      text-align: center;
    }
    .collection-count-badge {
      display: inline-block;
      padding: 4px 12px;
      border: 1px solid var(--rarity-color, rgba(201,162,39,0.6));
      border-radius: 999px;
      background: rgba(0,0,0,0.6);
      color: var(--rarity-color, #e8c547);
      font-family: 'Cinzel', serif;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.1em;
      animation: ctaPulse 1.6s ease-in-out infinite;
    }
    @keyframes ctaPulse { 0%,100%{opacity:.4} 50%{opacity:1} }

    .rarity-pulse {
      position: absolute;
      top: 50%; left: 50%;
      width: 300px; height: 300px;
      margin: -150px 0 0 -150px;
      border-radius: 50%;
      background: radial-gradient(circle, var(--rarity-color, rgba(201,162,39,0.7)) 0%, transparent 70%);
      transform: scale(0);
      opacity: 0;
      pointer-events: none;
      z-index: 1;
    }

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
      font-family: var(--font-family-base);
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

    @media (max-width: 960px) {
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

      .detail-content-grid {
        grid-template-columns: 1fr;
      }

      .match-detail-overlay {
        overflow-y: auto;
      }

      .match-detail-stage {
        grid-template-columns: minmax(0, 1fr);
        gap: 16px;
        min-height: 0;
        width: 100%;
      }

      .match-card-shell,
      .match-detail-panel {
        grid-column: 1;
      }

      .match-card-img {
        width: min(290px, 72vw);
        max-height: 54vh;
      }

      .match-detail-panel {
        justify-self: center;
        width: min(430px, calc(100vw - 32px));
        min-width: 0;
        max-height: none;
      }
    }

    @media (max-width: 520px) {
      .detail-meta-grid,
      .detail-matchups {
        grid-template-columns: 1fr;
      }

      .match-spec-grid,
      .match-matchups,
      .match-legalities {
        grid-template-columns: 1fr;
      }

      .detail-panel-header {
        flex-direction: column;
      }

      .spot-card-img-bare {
        width: min(250px, 78vw);
      }
    }
  `,
})
export class CardDetailComponent implements OnChanges, AfterViewInit {
  private readonly cardService = inject(CardService);
  private readonly anim = inject(AnimationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly elRef = inject(ElementRef);

  private flotacionTL: gsap.core.Timeline | null = null;
  private glowTL: gsap.core.Timeline | null = null;

  @Input({ required: true }) cardId!: string;
  @Input() displayMode: 'collection' | 'match' = 'collection';
  @Input() collectionCount?: number;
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

  constructor() {
    effect(() => {
      if (this.card()) {
        setTimeout(() => this.runEntranceAnim());
      }
    });

    this.destroyRef.onDestroy(() => {
      this.anim.kill(this.flotacionTL);
      this.anim.kill(this.glowTL);
    });
  }

  ngAfterViewInit() {
    if (this.card()) {
      setTimeout(() => this.runEntranceAnim());
    }
  }

  private runEntranceAnim() {
    const img = (
      this.elRef.nativeElement.querySelector('.spot-card-img-bare') ??
      this.elRef.nativeElement.querySelector('.holo-card')
    ) as HTMLElement | null;
    const panel = this.elRef.nativeElement.querySelector('.spotlight-details-panel') as HTMLElement;
    const eyebrow = this.elRef.nativeElement.querySelector('.spot-eyebrow') as HTMLElement;
    const badge = this.elRef.nativeElement.querySelector('.collection-count-badge') as HTMLElement;
    const pulse = this.elRef.nativeElement.querySelector('.rarity-pulse') as HTMLElement;
    if (!img) return;

    this.anim.kill(this.flotacionTL);
    this.anim.kill(this.glowTL);

    img.style.animation = 'none';

    const tl = this.anim.timeline();

    if (pulse) {
      tl.fromTo(pulse,
        { scale: 0, opacity: 0.5 },
        { scale: 2.5, opacity: 0, duration: 0.9, ease: 'power2.out' },
        0,
      );
    }

    tl.fromTo(img,
      { opacity: 0, scale: 0.6, rotationY: -30, y: 80 },
      { opacity: 1, scale: 1, rotationY: 0, y: 0, duration: 0.7, ease: 'back.out(1.4)' },
    );

    const extras = [eyebrow, badge].filter(Boolean);
    if (extras.length) {
      tl.fromTo(extras,
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out', stagger: 0.08 },
        '-=0.2',
      );
    }

    if (panel) {
      tl.fromTo(panel,
        { opacity: 0, x: 20 },
        { opacity: 1, x: 0, duration: 0.4, ease: 'power2.out' },
        '-=0.1',
      );
    }

    tl.call(() => this.startLoops(img));
  }

  private startLoops(img: HTMLElement) {
    const wrap = img.parentElement as HTMLElement;
    this.flotacionTL = this.anim.timeline();
    this.flotacionTL.to(wrap, {
      '--float-offset': '-7px', duration: 2.8, ease: 'sine.inOut',
      repeat: -1, yoyo: true,
    });

    this.glowTL = this.anim.timeline();
    this.glowTL.to(img, {
      boxShadow: '0 50px 100px rgba(0,0,0,0.85), 0 0 120px var(--rarity-glow), inset 0 1px 0 rgba(255,255,255,0.06)',
      duration: 2.2, ease: 'sine.inOut',
      repeat: -1, yoyo: true,
    });
  }

  onTiltMove(event: MouseEvent) {
    const el = event.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;

    el.classList.add('tilting');
    el.style.transform =
      `translateY(var(--float-offset)) perspective(900px) rotateX(${((py - 0.5) * -10).toFixed(1)}deg) rotateY(${((px - 0.5) * 10).toFixed(1)}deg) scale(1.02)`;

    const img = el.querySelector('.spot-card-img-bare') as HTMLElement | null;
    if (img) {
      img.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      img.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    }
  }

  onTiltLeave(event: MouseEvent) {
    const el = event.currentTarget as HTMLElement;
    el.classList.remove('tilting');
    el.style.transform = 'translateY(var(--float-offset)) perspective(900px) rotateX(0deg) rotateY(0deg) scale(1)';
  }

  loadCard(cardId: string) {
    this.isLoading.set(true);
    this.error.set('');
    this.card.set(null);

    this.anim.kill(this.flotacionTL);
    this.anim.kill(this.glowTL);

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

  formatNumberList(values?: number[]): string {
    return values?.length ? values.join(', ') : 'None';
  }

  yesNo(value?: boolean): string {
    return value ? 'Yes' : 'No';
  }

  legalitiesEntries(legalities?: Record<string, string>): { key: string; value: string }[] {
    return Object.entries(legalities ?? {}).map(([key, value]) => ({ key, value }));
  }

  matchupKey(matchup: Weakness | Resistance): string {
    return `${matchup.type}:${matchup.value}`;
  }

  private errorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse && error.status === 404) {
      return 'Card not found';
    }
    return 'Unable to load card details';
  }

  isHoloEX(card: Card): boolean {
    return card.subtypes?.includes('EX') === true;
  }

  onHoloPointerMove(event: PointerEvent, cardEl: HTMLElement): void {
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const px = Math.min(Math.max(((event.clientX - rect.left) / rect.width) * 100, 0), 100);
    const py = Math.min(Math.max(((event.clientY - rect.top) / rect.height) * 100, 0), 100);
    const cx = px - 50;
    const cy = py - 50;
    cardEl.style.setProperty('--pointer-x', `${px.toFixed(1)}%`);
    cardEl.style.setProperty('--pointer-y', `${py.toFixed(1)}%`);
    cardEl.style.setProperty('--background-x', `${(37 + (px / 100) * 26).toFixed(1)}%`);
    cardEl.style.setProperty('--background-y', `${(33 + (py / 100) * 34).toFixed(1)}%`);
    cardEl.style.setProperty('--rotate-x', `${(-cx / 3.5).toFixed(1)}deg`);
    cardEl.style.setProperty('--rotate-y', `${(cy / 3.5).toFixed(1)}deg`);
    cardEl.style.setProperty('--card-opacity', '1');
  }

  onHoloPointerLeave(cardEl: HTMLElement): void {
    cardEl.style.setProperty('--rotate-x', '0deg');
    cardEl.style.setProperty('--rotate-y', '0deg');
    cardEl.style.setProperty('--card-opacity', '0');
    cardEl.style.setProperty('--background-x', '50%');
    cardEl.style.setProperty('--background-y', '50%');
  }
}
