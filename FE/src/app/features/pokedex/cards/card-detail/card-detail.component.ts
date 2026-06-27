import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  NgZone,
  ViewChild,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NgIconComponent } from '@ng-icons/core';
import { Card, Weakness, Resistance, isPokemonSupertype } from '../../../../shared/models/card.models';
import { AnimationService } from '../../../../core/services/animation.service';
import { CardService } from '../../../../shared/services/card.service';
import { RarityService } from '../../../shop/services/rarity.service';
import { InPlayPokemonDTO } from '../../../game/game-board/game.models';
import { energyIconUrl } from '../../../game/utils/energy-icon.utils';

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

@Component({
  selector: 'app-card-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, NgIconComponent],
  template: `
    @let cardValue = card();
    @let rk = cardValue ? rarityKey(cardValue) : 'common';

    <!-- OVERLAY / MATCH MODES (COLLECTION OVERLAY & MATCH SPECS) -->
    @if (displayMode() === 'collection' || displayMode() === 'match') {
      <div
        class="card-spotlight-overlay"
        [class]="'card-spotlight-overlay spotlight-bg-' + rk + (hasCosmos(rk) ? ' has-cosmos' : '')"
        [class.match-detail-overlay]="displayMode() === 'match'"
        [style.--rarity-color]="rarityColor(rk)"
        [style.--rarity-glow]="rarityGlow(rk)"
        role="dialog"
        aria-modal="true"
      >
        <button class="spotlight-close" (click)="closePanel($event)" [attr.aria-label]="'COMMON.CLOSE' | translate">x</button>
        
        @if (isLoading()) {
          <div class="spotlight-state" (click)="$event.stopPropagation()">
            <img class="codemon-spinner codemon-spinner--lg" src="assets/codemon-loader.svg" alt="Loading">
            <span>{{ 'POKEDEX.DETAIL.LOADING' | translate }}</span>
          </div>
        } @else if (error()) {
          <div class="spotlight-state spotlight-error" (click)="$event.stopPropagation()">
            <strong>{{ error() }}</strong>
            <span>{{ 'POKEDEX.DETAIL.ERROR_HINT' | translate }}</span>
          </div>
        } @else if (cardValue) {
          @if (displayMode() === 'match') {
            <!-- MATCH MODE STAGE -->
            <div class="match-detail-stage" (click)="$event.stopPropagation()">
              <div class="match-card-shell">
                <img [src]="cardValue.imageLargeUrl" [alt]="cardValue.name" class="match-card-img" />
              </div>
              <aside class="match-detail-panel">
                <header class="match-detail-header">
                  <h2>{{ cardValue.name }}</h2>
                  <div class="match-detail-tags">
                    <span>{{ cardValue.supertype }}</span>
                    @for (subtype of cardValue.subtypes; track subtype) {
                      <span>{{ subtype }}</span>
                    }
                    <span>{{ rarityLabel(cardValue.rarity ?? '') }}</span>
                    @if (cardValue.number) {
                      <span>#{{ cardValue.number }}</span>
                    }
                  </div>
                  @if (cardValue.evolvesFrom) {
                    <p class="match-evolves">{{ 'POKEDEX.DETAIL.EVOLVES_FROM' | translate }} {{ cardValue.evolvesFrom }}</p>
                  }
                </header>
                <section class="match-spec-grid">
                  @if (inPlayPokemon(); as ip) {
                    <div class="match-spec"><span>{{ 'POKEDEX.DETAIL.MATCH.CURRENT_HP' | translate }}</span><strong>{{ ip.currentHp }} / {{ ip.maxHp }}</strong></div>
                  } @else if (isPokemon(cardValue) && cardValue.hp) {
                    <div class="match-spec"><span>{{ 'POKEDEX.DETAIL.MATCH.HP' | translate }}</span><strong>{{ cardValue.hp }}</strong></div>
                  }
                  
                  @if (cardValue.types?.length) {
                    <div class="match-spec">
                      <span>{{ 'POKEDEX.DETAIL.MATCH.TYPES' | translate }}</span>
                      <strong>{{ translatedTypes(cardValue.types) }}</strong>
                    </div>
                  }
                  
                  @if (cardValue.retreatCost?.length || cardValue.weaknesses?.length || cardValue.resistances?.length) {
                    <div class="match-combat-strip match-spec--wide">
                      @if (cardValue.retreatCost?.length) {
                        <div class="match-combat-item" [attr.aria-label]="'POKEDEX.DETAIL.MATCH.RETREAT' | translate">
                          <span>{{ 'POKEDEX.DETAIL.MATCH.RETREAT' | translate }}</span>
                          <div class="match-energy-pips">
                            @for (cost of cardValue.retreatCost; track $index) {
                              @if (energyIcon(cost); as icon) {
                                <img [src]="'energyTypeIconsv3/' + icon + '.svg'" [alt]="translatedTypes([cost])" />
                              }
                            }
                          </div>
                        </div>
                      }
                      @if (cardValue.weaknesses?.length) {
                        <div class="match-combat-item" [attr.aria-label]="'POKEDEX.DETAIL.WEAKNESSES' | translate">
                          <span>{{ 'POKEDEX.DETAIL.WEAKNESSES' | translate }}</span>
                          <div class="match-energy-pips">
                            @for (weakness of cardValue.weaknesses; track matchupKey(weakness)) {
                              @if (energyIcon(weakness.type); as icon) {
                                <img [src]="'energyTypeIconsv3/' + icon + '.svg'" [alt]="translatedTypes([weakness.type])" />
                              }
                              <b>{{ weakness.value }}</b>
                            }
                          </div>
                        </div>
                      }
                      @if (cardValue.resistances?.length) {
                        <div class="match-combat-item" [attr.aria-label]="'POKEDEX.DETAIL.RESISTANCES' | translate">
                          <span>{{ 'POKEDEX.DETAIL.RESISTANCES' | translate }}</span>
                          <div class="match-energy-pips">
                            @for (resistance of cardValue.resistances; track matchupKey(resistance)) {
                              @if (energyIcon(resistance.type); as icon) {
                                <img [src]="'energyTypeIconsv3/' + icon + '.svg'" [alt]="translatedTypes([resistance.type])" />
                              }
                              <b>{{ resistance.value }}</b>
                            }
                          </div>
                        </div>
                      }
                    </div>
                  }
                  
                  @if (inPlayPokemon()?.attachedEnergies?.length) {
                    <div class="match-spec match-spec--wide">
                      <span>{{ 'POKEDEX.DETAIL.MATCH.ATTACHED_ENERGIES' | translate }}</span>
                      <div class="match-energy-pips">
                        @for (e of inPlayPokemon()!.attachedEnergies; track $index) {
                          <img [src]="energyIconUrl(e)" alt="" />
                        }
                      </div>
                    </div>
                  }

                  @if (inPlayPokemon()?.damage) {
                    <div class="match-spec">
                      <span>{{ 'POKEDEX.DETAIL.MATCH.DAMAGE' | translate }}</span>
                      <strong class="match-damage">{{ inPlayPokemon()!.damage }}</strong>
                    </div>
                  }

                  @if (inPlayPokemon()?.statusConditions?.length) {
                    <div class="match-spec match-spec--wide">
                      <span>{{ 'POKEDEX.DETAIL.MATCH.STATUS' | translate }}</span>
                      <div class="match-status-list">
                        @for (s of inPlayPokemon()!.statusConditions; track s) {
                          <span [style.background-color]="statusColor(s)">
                            {{ statusLabel(s) }}
                          </span>
                        }
                      </div>
                    </div>
                  }
                </section>

                @if (cardValue.abilities?.length) {
                  <h3 class="match-section-title">{{ 'POKEDEX.DETAIL.ABILITIES' | translate }}</h3>
                  @for (ability of cardValue.abilities; track ability.name; let abilityIndex = $index) {
                    <article class="match-rule match-rule--ability">
                      <div class="match-rule-header">
                        <strong>{{ translatedAbilityName(cardValue, abilityIndex, ability.name) }}</strong>
                        <span class="match-rule-badge">{{ translatedAbilityType(cardValue, abilityIndex, ability.type) }}</span>
                      </div>
                      @if (ability.text) {
                        <p>{{ translatedAbilityText(cardValue, abilityIndex, ability.text) }}</p>
                      }
                    </article>
                  }
                }
                @if (cardValue.attacks?.length) {
                  <h3 class="match-section-title">{{ 'POKEDEX.DETAIL.ATTACKS' | translate }}</h3>
                  @for (attack of cardValue.attacks; track attack.name; let attackIndex = $index) {
                    <article class="match-rule">
                      <div class="match-rule-header">
                        <strong>{{ translatedAttackName(cardValue, attackIndex, attack.name) }}</strong>
                        @if (attack.damage) {
                          <span class="match-attack-damage">{{ attack.damage }}</span>
                        }
                      </div>
                      @if (attack.cost.length) {
                        <div class="match-attack-cost" [attr.aria-label]="translatedTypes(attack.cost)">
                          @for (cost of attack.cost; track $index) {
                            @if (energyIcon(cost); as icon) {
                              <img [src]="'energyTypeIconsv3/' + icon + '.svg'" [alt]="translatedTypes([cost])" />
                            }
                          }
                        </div>
                      }
                      @if (attack.text) {
                        <p>{{ translatedAttackText(cardValue, attackIndex, attack.text) }}</p>
                      }
                    </article>
                  }
                }
                @if (cardValue.rules?.length) {
                  <h3 class="match-section-title">{{ 'POKEDEX.DETAIL.RULES' | translate }}</h3>
                  @for (rule of cardValue.rules; track rule; let ruleIndex = $index) {
                    <article class="match-rule">
                      <p>{{ translatedRule(cardValue, ruleIndex, rule) }}</p>
                    </article>
                  }
                }
                @if (cardValue.flavorText) {
                  <h3 class="match-section-title">{{ 'POKEDEX.DETAIL.DESCRIPTION' | translate }}</h3>
                  <p class="match-flavor">{{ cardValue.flavorText }}</p>
                }
              </aside>
            </div>
          } @else {
            <!-- COLLECTION OVERLAY MODE (LEGACY CENTERED LOOK) -->
            <div class="rarity-pulse" [style.--rarity-color]="rarityColor(rk)"></div>
            <div class="card-spotlight-stage" (click)="$event.stopPropagation()">
              <div class="spotlight-card-column">
                <div class="spot-eyebrow">* {{ rarityLabel(cardValue.rarity ?? '') }}</div>
                <div class="spot-card-tilt-wrap">
                  <img [src]="cardValue.imageLargeUrl" [alt]="cardValue.name" class="spot-card-img-bare" 
                       [class]="'rarity-' + rk + (hasShimmer(rk) ? ' has-shimmer' : '')" />
                </div>
              </div>
              <aside class="spotlight-details-panel">
                <h2>{{ cardValue.name }}</h2>
                <div class="detail-meta-grid">
                  <div class="detail-meta-item"><span>HP</span><strong>{{ cardValue.hp }}</strong></div>
                  <div class="detail-meta-item"><span>Type</span><strong>{{ formatList(cardValue.types) }}</strong></div>
                </div>
              </aside>
            </div>
          }
        }
      </div>
    }

    @if (displayMode() === 'panel') {
      <div class="card-spotlight-panel"
        [style.--rarity-color]="rarityColor(rk)"
        [style.--rarity-glow]="rarityGlow(rk)">

        @if (isLoading()) {
          <div class="panel-state-view">
            <img class="codemon-spinner codemon-spinner--lg" src="assets/codemon-loader.svg" alt="Loading">
            <span>{{ 'POKEDEX.DETAIL.LOADING' | translate }}</span>
          </div>
        } @else if (error()) {
          <div class="panel-state-view">
            <strong>{{ error() }}</strong>
            <span>{{ 'POKEDEX.DETAIL.ERROR_HINT' | translate }}</span>
          </div>
        } @else if (cardValue) {

          <header class="panel-header">
            <div class="panel-header-left">
              <h1 class="panel-header-name">{{ cardValue.name }}</h1>
              <div class="panel-header-meta">
                @if (cardValue.number) {
                  <span class="panel-header-number">#{{ cardValue.number }}</span>
                }
                @if (formatTypeLine(cardValue)) {
                  <span class="panel-header-type">{{ formatTypeLine(cardValue) }}</span>
                }
              </div>
              @if (cardValue.evolvesFrom) {
                <span class="panel-header-evolve">↗ {{ 'POKEDEX.DETAIL.EVOLVES_FROM' | translate }} {{ cardValue.evolvesFrom }}</span>
              }
            </div>
            <div class="panel-header-right">
              <span class="rarity-eyebrow">* {{ rarityLabel(cardValue.rarity ?? '') }}</span>
              @if (collectionCount()) {
                <span class="collection-count-badge">x{{ collectionCount() }}</span>
              }
              <button class="panel-close-btn" (click)="closePanel($event)" [attr.aria-label]="'COMMON.CLOSE' | translate">
                <ng-icon name="heroXMark" size="20" />
              </button>
            </div>
          </header>

          <div class="panel-scroll-body">

            <div class="panel-visual-section">
              <div class="card-flip-wrapper" (click)="showCardBack.set(!showCardBack())">
                <div class="flip-inner" [class.flipped]="showCardBack()">

                  <div class="flip-face front">
                    <div class="spot-card-tilt-wrap">
                      <img [src]="cardValue.imageLargeUrl" [alt]="cardValue.name"
                           class="panel-card-img"
                           [class]="'rarity-' + rk + (hasShimmer(rk) ? ' has-shimmer' : '')"
                           [style.--rarity-color]="rarityColor(rk)"
                           [style.--rarity-glow]="rarityGlow(rk)" draggable="false" />
                    </div>
                  </div>

                  <div class="flip-face back">
                    @if (cardValue.hp) {
                      <div class="back-hp">HP {{ cardValue.hp }}</div>
                    }

                    <div class="back-combat-grid">
                      @if (cardValue.weaknesses?.length) {
                        <div class="back-combat-group">
                          <span class="back-combat-label">{{ 'POKEDEX.DETAIL.WEAKNESSES' | translate }}</span>
                          @for (weakness of cardValue.weaknesses; track matchupKey(weakness)) {
                            <span class="back-combat-val">{{ translatedType(weakness.type) }} {{ weakness.value }}</span>
                          }
                        </div>
                      }
                      @if (cardValue.resistances?.length) {
                        <div class="back-combat-group">
                          <span class="back-combat-label">{{ 'POKEDEX.DETAIL.RESISTANCES' | translate }}</span>
                          @for (resistance of cardValue.resistances; track matchupKey(resistance)) {
                            <span class="back-combat-val">{{ translatedType(resistance.type) }} {{ resistance.value }}</span>
                          }
                        </div>
                      }
                      @if (cardValue.retreatCost?.length) {
                        <div class="back-combat-group">
                          <span class="back-combat-label">{{ 'POKEDEX.DETAIL.RETREAT' | translate }}</span>
                          <span class="back-combat-val">{{ formatList(cardValue.retreatCost) }}</span>
                        </div>
                      }
                    </div>

                    @if (cardValue.attacks?.length) {
                      <div class="back-attacks">
                        @for (attack of cardValue.attacks!.slice(0, 2); track attack.name) {
                          <div class="back-attack-row">
                            <span class="back-attack-name">{{ attack.name }}</span>
                            @if (attack.damage) {
                              <span class="back-attack-dmg">{{ attack.damage }}</span>
                            }
                          </div>
                        }
                      </div>
                    }

                    @if (cardValue.abilities?.length) {
                      <div class="back-ability">
                        <span class="back-ability-name">{{ cardValue.abilities![0].name }}</span>
                        <span class="back-ability-type">{{ cardValue.abilities![0].type }}</span>
                      </div>
                    }

                    <button class="back-details-btn" (click)="scrollToData()">
                      View full details
                    </button>
                  </div>

                </div>
              </div>
            </div>

            <div class="panel-data-section">

              @if (cardValue.attacks?.length) {
                <section class="data-section">
                  <h3>{{ 'POKEDEX.DETAIL.ATTACKS' | translate }}</h3>
                  <div class="data-stack">
                    @for (attack of cardValue.attacks; track attack.name) {
                      <article class="attack-card">
                        @if (attack.cost.length) {
                          <div class="attack-cost">{{ formatList(attack.cost) }}</div>
                        }
                        <div class="attack-header">
                          <strong>{{ attack.name }}</strong>
                          @if (attack.damage) {
                            <span class="attack-damage">{{ attack.damage }}</span>
                          }
                        </div>
                        @if (attack.text) {
                          <p class="attack-desc">{{ attack.text }}</p>
                        }
                      </article>
                    }
                  </div>
                </section>
              }

              @if (cardValue.abilities?.length) {
                <section class="data-section">
                  <h3>{{ 'POKEDEX.DETAIL.ABILITIES' | translate }}</h3>
                  <div class="data-stack">
                    @for (ability of cardValue.abilities; track ability.name) {
                      <article class="ability-card">
                        <div class="ability-header">
                          <strong>{{ ability.name }}</strong>
                          <span class="ability-type">{{ ability.type }}</span>
                        </div>
                        <p>{{ ability.text }}</p>
                      </article>
                    }
                  </div>
                </section>
              }

              @if (cardValue.artist || cardValue.flavorText || showRulesInPanel(cardValue)) {
                <section class="data-section collection-section">
                  <h3>Collection</h3>
                  @if (cardValue.artist) {
                    <div class="artist-row">{{ cardValue.artist }}</div>
                  }
                  @if (cardValue.flavorText) {
                    <p class="flavor-text">{{ cardValue.flavorText }}</p>
                  }
                  @if (showRulesInPanel(cardValue)) {
                    <div class="rules-block">
                      @for (rule of cardValue.rules; track rule) {
                        <p>{{ rule }}</p>
                      }
                    </div>
                  }
                </section>
              }

            </div>

          </div>
        }
      </div>
    }

    @if (displayMode() === 'fullscreen') {
      <div class="card-fullscreen" (click)="$event.stopPropagation()">

        @if (isLoading()) {
          <div class="panel-state-view">
            <img class="codemon-spinner codemon-spinner--lg" src="assets/codemon-loader.svg" alt="Loading">
            <span>{{ 'POKEDEX.DETAIL.LOADING' | translate }}</span>
          </div>
        } @else if (error()) {
          <div class="panel-state-view">
            <strong>{{ error() }}</strong>
            <span>{{ 'POKEDEX.DETAIL.ERROR_HINT' | translate }}</span>
          </div>
        } @else if (cardValue) {

          <header class="fullscreen-header">
            <button class="fullscreen-close-btn" (click)="closePanel($event)" [attr.aria-label]="'COMMON.CLOSE' | translate">
              <ng-icon name="heroXMark" size="22" />
            </button>
            <div class="fullscreen-title">
              <h1 class="fullscreen-name">{{ cardValue.name }}</h1>
              <div class="fullscreen-meta">
                @if (cardValue.number) {
                  <span class="fullscreen-number">#{{ cardValue.number }}</span>
                }
                @if (formatTypeLine(cardValue)) {
                  <span class="fullscreen-type">{{ formatTypeLine(cardValue) }}</span>
                }
              </div>
            </div>
            <div class="fullscreen-extra">
              <span class="rarity-eyebrow">* {{ rarityLabel(cardValue.rarity ?? '') }}</span>
              @if (collectionCount()) {
                <span class="collection-count-badge">x{{ collectionCount() }}</span>
              }
            </div>
          </header>

          <div class="fullscreen-body">

            <div class="fullscreen-visual">
              <div class="card-flip-wrapper" (click)="showCardBack.set(!showCardBack())">
                <div class="flip-inner" [class.flipped]="showCardBack()">
                  <div class="flip-face front">
                    <div class="spot-card-tilt-wrap">
                      <img [src]="cardValue.imageLargeUrl" [alt]="cardValue.name"
                           class="fullscreen-card-img"
                           [class]="'rarity-' + rk + (hasShimmer(rk) ? ' has-shimmer' : '')"
                           [style.--rarity-color]="rarityColor(rk)"
                           [style.--rarity-glow]="rarityGlow(rk)" draggable="false" />
                    </div>
                  </div>
                  <div class="flip-face back">
                    @if (cardValue.hp) {
                      <div class="back-hp">HP {{ cardValue.hp }}</div>
                    }
                    <div class="back-combat-grid">
                      @if (cardValue.weaknesses?.length) {
                        <div class="back-combat-group">
                          <span class="back-combat-label">{{ 'POKEDEX.DETAIL.WEAKNESSES' | translate }}</span>
                          @for (weakness of cardValue.weaknesses; track matchupKey(weakness)) {
                            <span class="back-combat-val">{{ translatedType(weakness.type) }} {{ weakness.value }}</span>
                          }
                        </div>
                      }
                      @if (cardValue.resistances?.length) {
                        <div class="back-combat-group">
                          <span class="back-combat-label">{{ 'POKEDEX.DETAIL.RESISTANCES' | translate }}</span>
                          @for (resistance of cardValue.resistances; track matchupKey(resistance)) {
                            <span class="back-combat-val">{{ translatedType(resistance.type) }} {{ resistance.value }}</span>
                          }
                        </div>
                      }
                      @if (cardValue.retreatCost?.length) {
                        <div class="back-combat-group">
                          <span class="back-combat-label">{{ 'POKEDEX.DETAIL.RETREAT' | translate }}</span>
                          <span class="back-combat-val">{{ formatList(cardValue.retreatCost) }}</span>
                        </div>
                      }
                    </div>
                    @if (cardValue.attacks?.length) {
                      <div class="back-attacks">
                        @for (attack of cardValue.attacks!.slice(0, 2); track attack.name) {
                          <div class="back-attack-row">
                            <span class="back-attack-name">{{ attack.name }}</span>
                            @if (attack.damage) {
                              <span class="back-attack-dmg">{{ attack.damage }}</span>
                            }
                          </div>
                        }
                      </div>
                    }
                    @if (cardValue.abilities?.length) {
                      <div class="back-ability">
                        <span class="back-ability-name">{{ cardValue.abilities![0].name }}</span>
                        <span class="back-ability-type">{{ cardValue.abilities![0].type }}</span>
                      </div>
                    }
                    <button class="back-details-btn" (click)="scrollToFullscreenData()">
                      View full details
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div class="fullscreen-stats-row">
              @if (cardValue.hp) {
                <div class="fs-stat fs-stat-hp">HP {{ cardValue.hp }}</div>
              }
              @if (cardValue.weaknesses?.length) {
                <div class="fs-stat">
                  <span class="fs-stat-label">{{ 'POKEDEX.DETAIL.WEAK_SHORT' | translate }}</span>
                  @for (weakness of cardValue.weaknesses; track matchupKey(weakness)) {
                    <span>{{ translatedType(weakness.type) }} {{ weakness.value }}</span>
                  }
                </div>
              }
              @if (cardValue.resistances?.length) {
                <div class="fs-stat">
                  <span class="fs-stat-label">{{ 'POKEDEX.DETAIL.RESIST_SHORT' | translate }}</span>
                  @for (resistance of cardValue.resistances; track matchupKey(resistance)) {
                    <span>{{ translatedType(resistance.type) }} {{ resistance.value }}</span>
                  }
                </div>
              }
              @if (cardValue.retreatCost?.length) {
                <div class="fs-stat">
                  <span class="fs-stat-label">Retreat</span>
                  <span>{{ formatList(cardValue.retreatCost) }}</span>
                </div>
              }
            </div>

            <div class="fullscreen-data">
              @if (cardValue.attacks?.length) {
                <section class="data-section">
                  <h3>{{ 'POKEDEX.DETAIL.ATTACKS' | translate }}</h3>
                  <div class="data-stack">
                    @for (attack of cardValue.attacks; track attack.name) {
                      <article class="attack-card">
                        @if (attack.cost.length) {
                          <div class="attack-cost">{{ formatList(attack.cost) }}</div>
                        }
                        <div class="attack-header">
                          <strong>{{ attack.name }}</strong>
                          @if (attack.damage) {
                            <span class="attack-damage">{{ attack.damage }}</span>
                          }
                        </div>
                        @if (attack.text) {
                          <p class="attack-desc">{{ attack.text }}</p>
                        }
                      </article>
                    }
                  </div>
                </section>
              }
              @if (cardValue.abilities?.length) {
                <section class="data-section">
                  <h3>{{ 'POKEDEX.DETAIL.ABILITIES' | translate }}</h3>
                  <div class="data-stack">
                    @for (ability of cardValue.abilities; track ability.name) {
                      <article class="ability-card">
                        <div class="ability-header">
                          <strong>{{ ability.name }}</strong>
                          <span class="ability-type">{{ ability.type }}</span>
                        </div>
                        <p>{{ ability.text }}</p>
                      </article>
                    }
                  </div>
                </section>
              }
              @if (cardValue.artist || cardValue.flavorText || showRulesInPanel(cardValue)) {
                <section class="data-section collection-section">
                  <h3>Collection</h3>
                  @if (cardValue.artist) {
                    <div class="artist-row">{{ cardValue.artist }}</div>
                  }
                  @if (cardValue.flavorText) {
                    <p class="flavor-text">{{ cardValue.flavorText }}</p>
                  }
                  @if (showRulesInPanel(cardValue)) {
                    <div class="rules-block">
                      @for (rule of cardValue.rules; track rule) {
                        <p>{{ rule }}</p>
                      }
                    </div>
                  }
                </section>
              }
            </div>

          </div>
        }
      </div>
    }

    @if (displayMode() === 'split') {
      <div class="card-split card-detail-root">

        @if (isLoading()) {
          <div class="panel-state-view">
            <img class="codemon-spinner codemon-spinner--lg" src="assets/codemon-loader.svg" alt="Loading">
            <span>{{ 'POKEDEX.DETAIL.LOADING' | translate }}</span>
          </div>
        } @else if (error()) {
          <div class="panel-state-view">
            <strong>{{ error() }}</strong>
            <span>{{ 'POKEDEX.DETAIL.ERROR_HINT' | translate }}</span>
          </div>
        } @else if (cardValue) {

          <div class="split-left">
            <div class="sr-rarity-eyebrow">★ {{ rarityLabel(cardValue.rarity ?? '') }}</div>
            <div class="split-card-scene" #splitCardEl>
              <!-- Estructura ÚNICA para TODAS las cartas (estilo simeydotme/pokemon-cards-css):
                   mismo contenedor, tamaño, tilt, giro 360° y dorso. El holo es sólo la capa
                   .card__shine, que se activa por data-rarity (holo) o queda inactiva (común).
                   Las comunes muestran además un .card__glare (efecto "basic"). -->
              <div class="spot-card-tilt-wrap holo-tilt-wrap">
                <div class="card holo-card"
                     #holoCard
                     [class.masked]="!!holoMask(cardValue)"
                     [attr.data-rarity]="cardDataRarity(cardValue)"
                     [attr.data-supertype]="cardValue.supertype"
                     [attr.data-subtypes]="(cardValue.subtypes || []).join(' ').toLowerCase()"
                     [style.--mask]="holoMask(cardValue) ? 'url(' + holoMask(cardValue) + ')' : null"
                     [style.--rarity-color]="rarityColor(rk)"
                     [style.--rarity-glow]="rarityGlow(rk)">
                  <div class="card__translater">
                    <div class="card__rotator">
                      <img class="card__front"
                           [src]="cardValue.imageLargeUrl"
                           [alt]="cardName() || cardValue.name"
                           draggable="false" />
                      <div class="card__shine"></div>
                      @if (!holoRarity(cardValue)) {
                        <div class="card__glare"></div>
                      }
                    </div>
                  </div>
                  <!-- Dorso (mazo): versión sin el margen negro horneado del card-back.png original. -->
                  <img class="card-back-face" src="/custom-cards/fx/card-back-bleed.png" alt="" aria-hidden="true" draggable="false" />
                </div>
              </div>
            </div>
            <div class="sr-card-footer">
              @if (cardValue.artist) { <span>{{ cardValue.artist }}</span> }
              @if (cardValue.number) { <span>#{{ cardValue.number }}</span> }
            </div>
          </div>

          <div class="split-right">

            <div class="sr-header">
              <h2 class="sr-name">{{ cardValue.name }}</h2>
              @if (formatTypeLine(cardValue)) {
                <div class="sr-type-line">{{ formatTypeLine(cardValue) }}</div>
              }
              @if (cardValue.evolvesFrom) {
                <div class="sr-evolves-from">↗ {{ 'POKEDEX.DETAIL.EVOLVES_FROM' | translate }} {{ cardValue.evolvesFrom }}</div>
              }
            </div>

            @if (isPokemon(cardValue)) {

              <div class="sr-combat-row">
                @if (cardValue.hp) {
                  <div class="sr-hp-badge">HP {{ cardValue.hp }}</div>
                }
                @if (cardValue.weaknesses?.length) {
                  <div class="sr-combat-pill">
                    <span class="sr-combat-label">{{ 'POKEDEX.DETAIL.WEAK_SHORT' | translate }}</span>
                    @for (w of cardValue.weaknesses; track matchupKey(w)) {
                      @if (energyIcon(w.type); as icon) {
                        <img [src]="'energyTypeIconsv3/' + icon + '.svg'" [alt]="w.type" class="sr-energy-pip" />
                      } @else {
                        <span class="sr-energy-dot" [style.background]="energyColor(w.type)"></span>
                      }
                      <span class="sr-combat-value">{{ w.value }}</span>
                    }
                  </div>
                }
                @if (cardValue.resistances?.length) {
                  <div class="sr-combat-pill">
                    <span class="sr-combat-label">{{ 'POKEDEX.DETAIL.RESIST_SHORT' | translate }}</span>
                    @for (r of cardValue.resistances; track matchupKey(r)) {
                      @if (energyIcon(r.type); as icon) {
                        <img [src]="'energyTypeIconsv3/' + icon + '.svg'" [alt]="r.type" class="sr-energy-pip" />
                      } @else {
                        <span class="sr-energy-dot" [style.background]="energyColor(r.type)"></span>
                      }
                      <span class="sr-combat-value">{{ r.value }}</span>
                    }
                  </div>
                }
                @if (cardValue.retreatCost?.length) {
                  <div class="sr-combat-pill">
                    <span class="sr-combat-label">{{ 'POKEDEX.DETAIL.RETREAT' | translate }}</span>
                    @for (c of cardValue.retreatCost; track $index) {
                      @if (energyIcon(c); as icon) {
                        <img [src]="'energyTypeIconsv3/' + icon + '.svg'" [alt]="c" class="sr-energy-pip" />
                      } @else {
                        <span class="sr-energy-dot sr-energy-dot--colorless"></span>
                      }
                    }
                  </div>
                }
              </div>

              @if (cardValue.attacks?.length) {
                <section class="sr-section">
                  <h3 class="sr-section-title">{{ 'POKEDEX.DETAIL.ATTACKS' | translate }}</h3>
                  <div class="sr-attack-list">
                    @for (attack of cardValue.attacks; track attack.name; let attackIndex = $index) {
                      <article class="sr-attack-card">
                        @if (attack.cost.length) {
                          <div class="sr-attack-cost-pips">
                            @for (c of attack.cost; track $index) {
                              @if (energyIcon(c); as icon) {
                                <img [src]="'energyTypeIconsv3/' + icon + '.svg'" [alt]="c" class="sr-energy-pip" />
                              } @else {
                                <span class="sr-energy-dot sr-energy-dot--colorless"></span>
                              }
                            }
                          </div>
                        }
                        <div class="sr-attack-row">
                          <strong class="sr-attack-name">{{ translatedAttackName(cardValue, attackIndex, attack.name) }}</strong>
                          @if (attack.damage) {
                            <span class="sr-attack-dmg" [style.color]="rarityColor(rk)">{{ attack.damage }}</span>
                          }
                        </div>
                        @if (attack.text) {
                          <p class="sr-attack-desc">{{ translatedAttackText(cardValue, attackIndex, attack.text) }}</p>
                        }
                      </article>
                    }
                  </div>
                </section>
              }

              @if (cardValue.abilities?.length) {
                <section class="sr-section">
                  <h3 class="sr-section-title">{{ 'POKEDEX.DETAIL.ABILITIES' | translate }}</h3>
                  @for (ability of cardValue.abilities; track ability.name; let abilityIndex = $index) {
                    <article class="sr-ability-card">
                      <div class="sr-ability-header">
                        <strong>{{ translatedAbilityName(cardValue, abilityIndex, ability.name) }}</strong>
                        <span class="sr-ability-type-badge">{{ translatedAbilityType(cardValue, abilityIndex, ability.type) }}</span>
                      </div>
                      <p>{{ translatedAbilityText(cardValue, abilityIndex, ability.text) }}</p>
                    </article>
                  }
                </section>
              }

              @if (showRulesInPanel(cardValue)) {
                <section class="sr-section">
                  <div class="sr-rules">
                    @for (rule of cardValue.rules; track rule; let ruleIndex = $index) {
                      <p>{{ translatedRule(cardValue, ruleIndex, rule) }}</p>
                    }
                  </div>
                </section>
              }

            } @else if (cardValue.supertype === 'Trainer') {

              @if (cardValue.subtypes?.length) {
                <span class="sr-subtype-badge">{{ translatedSubtype(cardValue.subtypes![0]) }}</span>
              }

              @if (cardValue.rules?.length) {
                <section class="sr-section">
                  @for (rule of cardValue.rules; track rule; let ruleIndex = $index) {
                    <p class="sr-effect-text">{{ translatedRule(cardValue, ruleIndex, rule) }}</p>
                  }
                </section>
              }

            } @else if (cardValue.supertype === 'Energy') {

              <div class="sr-energy-type-badge"
                   [style.--energy-color]="rarityColor(rk)">
                {{ cardValue.types?.[0] ?? 'Energy' }}
              </div>

              @if (cardValue.rules?.length) {
                <section class="sr-section">
                  @for (rule of cardValue.rules; track rule; let ruleIndex = $index) {
                    <p class="sr-effect-text">{{ translatedRule(cardValue, ruleIndex, rule) }}</p>
                  }
                </section>
              } @else {
                <p class="sr-energy-flavor">
                  {{ 'POKEDEX.DETAIL.PROVIDES_ENERGY' | translate:{ type: translatedType(cardValue.types?.[0] ?? '') } }}
                </p>
              }

              <div class="sr-energy-meta">
                @if (cardValue.subtypes?.length) {
                  <span class="sr-mini-badge">{{ cardValue.subtypes?.[0] }}</span>
                }
                @if (cardValue.rarity) {
                  <span class="sr-mini-badge">{{ cardValue.rarity }}</span>
                }
              </div>

            }

          </div>

        }
      </div>
    }
  `,
  styles: `
    :host { display: contents; }

    /* OVERLAY STYLES (COLLECTION/MATCH) — UNCHANGED */
    .card-spotlight-overlay {
      position: fixed; inset: 0; z-index: 950;
      display: flex; align-items: center; justify-content: center; padding: 28px;
      background: radial-gradient(ellipse at center, var(--rarity-bg, rgba(201,162,39,0.15)) 0%, rgba(0,0,0,0.94) 75%);
      backdrop-filter: blur(24px); animation: spotIn 0.35s ease both; perspective: 1500px;
      overflow: hidden;
    }
    @keyframes spotIn { from { opacity: 0; } to { opacity: 1; } }

    /* ── MATCH INSPECTION MODE ── */
    .match-detail-overlay {
      z-index: calc(var(--z-game-modal, 1000) + 1);
      padding: clamp(16px, 3vw, 32px);
    }

    .match-detail-stage {
      position: relative;
      z-index: 2;
      display: grid;
      grid-template-columns: minmax(190px, 300px) minmax(0, 470px);
      align-items: stretch;
      gap: clamp(18px, 3vw, 30px);
      width: min(100%, 850px);
      max-height: min(82dvh, 620px);
      animation: spotStageIn 0.5s 0.15s ease both;
    }

    @keyframes spotStageIn {
      from { opacity: 0; transform: translateY(20px); }
      to { opacity: 1; transform: translateY(0); }
    }

    .match-card-shell {
      display: grid;
      place-items: center;
      min-width: 0;
      min-height: 0;
      padding: clamp(10px, 2vw, 16px);
      border-radius: 10px;
      background: transparent;
      overflow: hidden;
    }

    .match-card-img {
      display: block;
      width: min(100%, calc((82dvh - 48px) * 0.7168));
      max-width: 270px;
      max-height: calc(82dvh - 48px);
      height: auto;
      object-fit: contain;
      border-radius: 10px;
      box-shadow: 0 18px 34px rgba(0,0,0,0.55);
    }

    .match-detail-panel {
      min-width: 0;
      min-height: 0;
      overflow: auto;
      padding: clamp(13px, 2vw, 18px);
      border: 1px solid rgba(255,255,255,0.12);
      border-left: 2px solid var(--rarity-color);
      border-radius: 10px;
      background:
        linear-gradient(180deg, rgba(255,255,255,0.065), rgba(255,255,255,0.025)),
        rgba(5,7,14,0.82);
      box-shadow:
        0 34px 70px rgba(0,0,0,0.58),
        inset 0 1px 0 rgba(255,255,255,0.06);
      backdrop-filter: blur(14px);
      scrollbar-color: var(--rarity-color) transparent;
    }

    .match-detail-header {
      display: flex;
      flex-direction: column;
      gap: 7px;
      padding-bottom: 10px;
      border-bottom: 1px solid rgba(255,255,255,0.09);
    }

    .match-detail-header h2 {
      margin: 0;
      color: #f0e8d0;
      font-family: var(--font-family-base);
      font-size: clamp(20px, 3vw, 28px);
      line-height: 1.08;
    }

    .match-detail-tags {
      display: flex;
      flex-wrap: wrap;
      gap: 5px;
    }

    .match-detail-tags span {
      min-width: 0;
      padding: 4px 7px;
      border: 1px solid color-mix(in srgb, var(--rarity-color), white 18%);
      border-radius: 999px;
      background: color-mix(in srgb, var(--rarity-color), transparent 84%);
      color: var(--rarity-color);
      font-size: 9px;
      font-weight: 500;
      letter-spacing: 0.12em;
      line-height: 1.2;
      text-transform: uppercase;
    }

    .match-evolves {
      margin: 0;
      color: rgba(240,232,208,.58);
      font-size: 12px;
      line-height: 1.4;
    }

    .match-spec-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 6px;
      margin-top: 10px;
    }

    .match-spec {
      min-width: 0;
      padding: 8px 9px;
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 6px;
      background: rgba(255,255,255,0.035);
    }

    .match-spec--wide {
      grid-column: 1 / -1;
    }

    .match-spec span {
      display: block;
      margin-bottom: 3px;
      color: rgba(240,232,208,0.44);
      font-size: 9px;
      letter-spacing: 0.14em;
      line-height: 1.2;
      text-transform: uppercase;
    }

    .match-spec strong {
      color: rgba(240,232,208,0.88);
      font-size: 12px;
      line-height: 1.35;
      overflow-wrap: anywhere;
    }

    .match-combat-strip {
      display: flex;
      align-items: stretch;
      overflow: hidden;
      border: 1px solid rgba(255,255,255,.08);
      border-radius: 7px;
      background: rgba(255,255,255,.028);
    }

    .match-combat-item {
      flex: 1 1 0;
      min-width: 0;
      padding: 7px 8px;
      border-right: 1px solid rgba(255,255,255,.07);
    }

    .match-combat-item:last-child { border-right: 0; }

    .match-combat-item > span {
      display: block;
      margin-bottom: 4px;
      color: rgba(240,232,208,.42);
      font-size: 8px;
      letter-spacing: .1em;
      text-transform: uppercase;
    }

    .match-energy-pips {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 4px;
      margin-top: 3px;
    }

    .match-energy-pips img {
      width: 15px;
      height: 15px;
      border-radius: 50%;
    }

    .match-energy-pips b {
      color: rgba(240,232,208,.9);
      font-size: 11px;
      line-height: 1;
    }

    .match-damage { color: #fb7185 !important; }

    .match-status-list {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      margin-top: 3px;
    }

    .match-status-list span {
      padding: 2px 5px;
      border-radius: 4px;
      color: white;
      font-size: 9px;
      font-weight: 700;
    }

    .match-rule {
      margin-top: 7px;
      padding: 9px 10px;
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 6px;
      background: rgba(0,0,0,0.22);
    }

    .match-section-title {
      margin: 12px 0 0;
      color: var(--rarity-color);
      font-family: var(--font-family-base);
      font-size: 10px;
      font-weight: 600;
      letter-spacing: .16em;
      text-transform: uppercase;
    }

    .match-rule-header {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
    }

    .match-rule-badge,
    .match-attack-damage {
      flex: 0 0 auto;
      color: var(--rarity-color);
      font-size: 11px;
      font-weight: 700;
    }

    .match-rule-badge {
      padding: 3px 6px;
      border: 1px solid color-mix(in srgb, var(--rarity-color), transparent 45%);
      border-radius: 999px;
      letter-spacing: .08em;
      text-transform: uppercase;
    }

    .match-attack-damage {
      color: #f0e8d0;
      font-size: 16px;
    }

    .match-attack-cost {
      display: flex;
      align-items: center;
      gap: 4px;
      margin-top: 5px;
    }

    .match-attack-cost img {
      width: 15px;
      height: 15px;
      border-radius: 50%;
    }

    .match-flavor {
      margin: 8px 0 0;
      padding: 12px 13px;
      border-left: 2px solid var(--rarity-color);
      color: rgba(240,232,208,.62);
      font-size: 12px;
      font-style: italic;
      line-height: 1.5;
    }

    .match-rule strong {
      display: block;
      color: #f0e8d0;
      font-size: 14px;
      line-height: 1.25;
    }

    .match-rule p {
      margin: 5px 0 0;
      color: rgba(240,232,208,0.68);
      font-size: 12px;
      line-height: 1.38;
    }

    /* ── PANEL CONTAINER ── */
    .card-spotlight-panel {
      --rarity-color: #c9a227;
      --rarity-glow: rgba(201, 162, 39, 0.4);
      display: flex; flex-direction: column;
      height: 100dvh;
      background: #12121a;
      border-left: 1px solid rgba(255,255,255,0.08);
      overflow: hidden;
    }

    /* ── STICKY HEADER ── */
    .panel-header {
      position: sticky; top: 0; z-index: 10;
      display: flex; align-items: flex-start; justify-content: space-between;
      gap: 0.75rem;
      padding: 1rem 1rem 0.75rem;
      background: #12121a;
      border-bottom: 1px solid rgba(255,255,255,0.06);
    }
    .panel-header-left {
      display: flex; flex-direction: column;
      gap: 0.15rem;
      min-width: 0;
    }
    .panel-header-name {
      margin: 0;
      font-size: 1.25rem; font-weight: 700; line-height: 1.2;
      color: #f0e8d0;
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .panel-header-meta {
      display: flex; align-items: baseline;
      gap: 0.4rem;
      flex-wrap: wrap;
    }
    .panel-header-number {
      font-size: 0.7rem;
      color: rgba(240,232,208,0.35);
      letter-spacing: 0.06em;
    }
    .panel-header-type {
      font-size: 0.72rem;
      color: rgba(240,232,208,0.5);
    }
    .panel-header-evolve {
      font-size: 0.65rem;
      color: rgba(240,232,208,0.4);
    }
    .panel-header-right {
      display: flex; align-items: center;
      gap: 0.5rem;
      flex-shrink: 0;
    }

    .rarity-eyebrow {
      font-size: 0.6rem; font-weight: 600;
      letter-spacing: 0.3em; text-transform: uppercase;
      color: var(--rarity-color, rgba(201,162,39,0.7));
    }
    .collection-count-badge {
      font-size: 0.65rem; font-weight: 700;
      padding: 0.2rem 0.5rem;
      border-radius: 4px;
      background: rgba(255,255,255,0.06);
      color: rgba(240,232,208,0.6);
    }
    .panel-close-btn {
      width: 32px; height: 32px; border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      background: rgba(0,0,0,0.55);
      color: rgba(255,255,255,0.65);
      cursor: pointer; border: none; transition: all 0.2s;
    }
    .panel-close-btn:hover { background: rgba(244,63,94,0.15); color: #f43f5e; }

    /* ── SCROLL BODY ── */
    .panel-scroll-body {
      position: relative;
      flex: 1; overflow-y: auto;
      display: flex; flex-direction: column;
    }
    .panel-scroll-body::after {
      content: '';
      position: sticky; bottom: 0; left: 0; right: 0;
      height: 24px;
      background: linear-gradient(to bottom, transparent, #12121a);
      pointer-events: none;
    }

    /* ── VISUAL CARD SECTION ── */
    .panel-visual-section {
      display: flex; flex-direction: column; align-items: center;
      padding: 1rem 1rem 0.75rem;
      flex-shrink: 0;
    }

    .card-flip-wrapper {
      width: 100%; max-width: 300px;
      aspect-ratio: 1 / 1.4;
      perspective: 1200px;
      cursor: pointer;
    }
    .flip-inner {
      position: relative; width: 100%; height: 100%;
      transition: transform 0.5s cubic-bezier(0.23, 1, 0.32, 1);
      transform-style: preserve-3d;
    }
    .flip-inner.flipped { transform: rotateY(180deg); }
    .flip-face {
      position: absolute; inset: 0;
      backface-visibility: hidden; -webkit-backface-visibility: hidden;
      border-radius: 10px; overflow: hidden;
    }
    .flip-face.front {
      z-index: 2;
      background: radial-gradient(circle, #1a1a2e, #0a0a0f);
    }
    .flip-face.back {
      z-index: 1; transform: rotateY(180deg);
      display: flex; flex-direction: column;
      padding: 0.75rem;
      background: linear-gradient(180deg, #161625, #0d0d18);
      border: 1px solid rgba(255,255,255,0.06);
      overflow-y: auto;
    }

    .panel-card-img {
      width: 100%; height: 100%;
      object-fit: contain;
      border-radius: 10px;
      filter: drop-shadow(0 10px 30px rgba(0,0,0,0.5));
    }

    /* ── FLIP BACK CONTENT ── */
    .back-hp {
      font-size: 1.1rem; font-weight: 800;
      color: #10b981;
      padding-bottom: 0.5rem;
      border-bottom: 1px solid rgba(255,255,255,0.06);
      margin-bottom: 0.5rem;
    }
    .back-combat-grid {
      display: flex; flex-direction: column;
      gap: 0.35rem;
      margin-bottom: 0.5rem;
    }
    .back-combat-group {
      display: flex; align-items: baseline;
      gap: 0.35rem;
    }
    .back-combat-label {
      font-size: 0.5rem; letter-spacing: 0.1em; text-transform: uppercase;
      color: rgba(240,232,208,0.3);
      min-width: 44px;
    }
    .back-combat-val {
      font-size: 0.65rem; font-weight: 600;
      color: rgba(240,232,208,0.6);
    }

    .back-attacks {
      display: flex; flex-direction: column;
      gap: 0.25rem;
      padding: 0.4rem 0;
      border-top: 1px solid rgba(255,255,255,0.04);
      border-bottom: 1px solid rgba(255,255,255,0.04);
      margin-bottom: 0.4rem;
    }
    .back-attack-row {
      display: flex; justify-content: space-between; align-items: baseline;
    }
    .back-attack-name {
      font-size: 0.65rem; font-weight: 600;
      color: #f0e8d0;
    }
    .back-attack-dmg {
      font-size: 0.75rem; font-weight: 800;
      color: var(--rarity-color, rgba(201,162,39,0.9));
    }

    .back-ability {
      display: flex; align-items: baseline;
      gap: 0.4rem;
      margin-bottom: 0.5rem;
    }
    .back-ability-name {
      font-size: 0.6rem; font-weight: 600;
      color: #a78bfa;
    }
    .back-ability-type {
      font-size: 0.5rem; letter-spacing: 0.08em; text-transform: uppercase;
      color: rgba(240,232,208,0.35);
    }

    .back-details-btn {
      margin-top: auto;
      padding: 0.4rem;
      width: 100%;
      font-size: 0.6rem; font-weight: 600; letter-spacing: 0.05em;
      color: var(--rarity-color, rgba(201,162,39,0.8));
      background: rgba(201,162,39,0.06);
      border: 1px solid rgba(201,162,39,0.12);
      border-radius: 6px;
      cursor: pointer;
      transition: all 0.2s;
    }
    .back-details-btn:hover {
      background: rgba(201,162,39,0.12);
    }

    /* ── DATA PANEL ── */
    .panel-data-section {
      display: flex; flex-direction: column;
      gap: 0.9rem;
      padding: 0 1rem 2rem;
    }

    .data-section h3 {
      margin: 0 0 0.5rem;
      font-size: 0.6rem; font-weight: 700;
      letter-spacing: 0.2em; text-transform: uppercase;
      color: var(--rarity-color, rgba(201,162,39,0.8));
    }
    .data-stack {
      display: flex; flex-direction: column;
      gap: 0.5rem;
    }

    /* Attack cards */
    .attack-card {
      padding: 0.75rem 0.875rem;
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 8px;
      background: rgba(0,0,0,0.25);
    }
    .attack-card .attack-cost {
      display: inline-block;
      margin-bottom: 0.3rem;
      padding: 0.1rem 0.4rem;
      font-size: 0.55rem; letter-spacing: 0.08em; text-transform: uppercase;
      background: rgba(255,255,255,0.04);
      border-radius: 4px;
      color: rgba(240,232,208,0.45);
    }
    .attack-header {
      display: flex; justify-content: space-between; align-items: baseline;
    }
    .attack-header strong {
      font-size: 0.875rem;
      color: #f0e8d0;
    }
    .attack-damage {
      font-size: 1.05rem; font-weight: 800;
      color: var(--rarity-color, rgba(201,162,39,0.9));
    }
    .attack-desc {
      margin: 0.5rem 0 0;
      padding-top: 0.5rem;
      border-top: 1px solid rgba(255,255,255,0.05);
      font-size: 0.72rem; line-height: 1.5;
      color: rgba(240,232,208,0.6);
      overflow-wrap: break-word; word-break: break-word;
    }

    /* Ability cards */
    .ability-card {
      padding: 0.75rem 0.875rem;
      border: 1px solid rgba(255,255,255,0.08);
      border-left: 2px solid var(--rarity-color, rgba(201,162,39,0.5));
      border-radius: 8px;
      background: rgba(0,0,0,0.25);
    }
    .ability-header {
      display: flex; align-items: baseline; gap: 0.5rem;
    }
    .ability-header strong {
      font-size: 0.8rem;
      color: #f0e8d0;
    }
    .ability-type {
      font-size: 0.55rem; letter-spacing: 0.08em; text-transform: uppercase;
      color: rgba(240,232,208,0.4);
    }
    .ability-card p {
      margin: 0.35rem 0 0;
      font-size: 0.72rem; line-height: 1.5;
      color: rgba(240,232,208,0.6);
    }

    /* Collection section */
    .collection-section {
      border-top: 1px solid rgba(255,255,255,0.06);
      padding-top: 0.75rem;
    }
    .artist-row {
      font-size: 0.75rem;
      color: rgba(240,232,208,0.65);
      margin-top: 0.25rem;
    }
    .flavor-text {
      margin: 0.4rem 0 0;
      font-style: italic;
      font-size: 0.7rem; line-height: 1.5;
      color: rgba(240,232,208,0.5);
      border-left: 2px solid var(--rarity-color, rgba(201,162,39,0.3));
      padding: 0.15rem 0 0.15rem 0.5rem;
    }
    .rules-block {
      margin-top: 0.25rem;
    }
    .rules-block p {
      margin: 0.15rem 0;
      font-size: 0.65rem; line-height: 1.4;
      color: rgba(240,232,208,0.45);
    }

    /* Shared state views */
    .panel-state-view {
      flex: 1; display: flex; flex-direction: column;
      align-items: center; justify-content: center;
      gap: 0.75rem;
      color: rgba(240,232,208,0.5);
      font-size: 0.8rem;
    }
    .panel-state-view strong {
      color: #f43f5e;
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }

    /* ── FULLSCREEN MODE ── */
    .card-fullscreen {
      display: flex; flex-direction: column;
      width: 100%; max-width: 740px;
      height: 100dvh;
      background: #12121a;
      border-radius: 0;
      overflow: hidden;
    }

    .fullscreen-header {
      display: flex; align-items: center; gap: 1rem;
      padding: 0.75rem 1rem;
      flex-shrink: 0;
      border-bottom: 1px solid rgba(255,255,255,0.06);
    }
    .fullscreen-close-btn {
      width: 36px; height: 36px; border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      background: rgba(0,0,0,0.55);
      color: rgba(255,255,255,0.65);
      cursor: pointer; border: none; transition: all 0.2s;
      flex-shrink: 0;
    }
    .fullscreen-close-btn:hover { background: rgba(244,63,94,0.15); color: #f43f5e; }
    .fullscreen-title { flex: 1; min-width: 0; }
    .fullscreen-name {
      margin: 0;
      font-size: 1.3rem; font-weight: 700; line-height: 1.2;
      color: #f0e8d0;
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .fullscreen-meta {
      display: flex; align-items: baseline; gap: 0.4rem;
      flex-wrap: wrap;
    }
    .fullscreen-number {
      font-size: 0.7rem;
      color: rgba(240,232,208,0.35);
      letter-spacing: 0.06em;
    }
    .fullscreen-type {
      font-size: 0.72rem;
      color: rgba(240,232,208,0.5);
    }
    .fullscreen-extra {
      display: flex; align-items: center; gap: 0.5rem;
      flex-shrink: 0;
    }

    .fullscreen-body {
      flex: 1; overflow-y: auto;
      display: flex; flex-direction: column;
      padding: 0 1.5rem 1rem;
    }

    .fullscreen-visual {
      display: flex; justify-content: center;
      padding: 1rem 0 0.5rem;
      flex-shrink: 0;
    }

    .fullscreen-card-img {
      width: 100%; height: 100%;
      object-fit: contain;
      border-radius: 10px;
      filter: drop-shadow(0 15px 40px rgba(0,0,0,0.6));
    }

    .fullscreen-stats-row {
      display: flex; flex-wrap: wrap; align-items: center;
      gap: 0.5rem;
      padding: 0.75rem 0;
      border-bottom: 1px solid rgba(255,255,255,0.06);
      flex-shrink: 0;
    }
    .fs-stat {
      display: flex; align-items: baseline;
      gap: 0.25rem;
      padding: 0.25rem 0.6rem;
      border: 1px solid rgba(255,255,255,0.06);
      border-radius: 6px;
      background: rgba(255,255,255,0.02);
      font-size: 0.7rem; font-weight: 600;
      color: rgba(240,232,208,0.6);
    }
    .fs-stat-hp {
      background: rgba(16,185,129,0.1);
      border-color: rgba(16,185,129,0.2);
      color: #10b981;
      font-size: 0.8rem; font-weight: 700;
    }
    .fs-stat-label {
      font-size: 0.5rem; letter-spacing: 0.08em; text-transform: uppercase;
      color: rgba(240,232,208,0.3);
    }

    .fullscreen-data {
      display: flex; flex-direction: column;
      gap: 0.9rem;
      padding: 1rem 0 2rem;
    }

    /* ── SPLIT MODE ── */
    .card-split {
      display: flex;
      align-items: stretch;
      flex: 1;
      min-height: 0;
      overflow: hidden;
      height: 100%;
    }

    .split-left {
      width: 42%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 1.5rem 1.75rem 1rem;
      gap: 0.75rem;
      background: radial-gradient(circle at 50% 40%, rgba(var(--rarity-rgb, 201,162,39), 0.08), transparent 65%);
      border-right: 1px solid rgba(255,255,255,0.06);
    }
    .sr-rarity-eyebrow {
      font-size: 10px;
      letter-spacing: 0.3em;
      text-transform: uppercase;
      color: var(--rarity-color, rgba(201,162,39,0.8));
      text-align: center;
    }
    .split-card-scene {
      display: flex;
      align-items: center;
      justify-content: center;
      flex: 1;
      width: 100%;
      /* Escena 3D para el flip/giro: la perspectiva va en el padre y el wrap es el "flipper". */
      perspective: 1000px;
    }

    .split-left .spot-card-tilt-wrap {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      height: 100%;
      transform-style: preserve-3d;
    }

    .sr-card-footer {
      display: flex; gap: 0.75rem;
      font-size: 10px;
      color: rgba(255,255,255,0.3);
      letter-spacing: 0.04em;
    }

    .split-right {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: center;
      overflow: hidden;
      padding: 1.25rem 1.5rem 1.25rem 1.25rem;
      gap: 0.75rem;
    }

    .sr-header { display: flex; flex-direction: column; gap: 2px; }
    .sr-name {
      margin: 0;
      font-size: 19px; font-weight: 500; line-height: 1.15;
      color: #f0e8d0;
    }
    .sr-type-line {
      font-size: 12px;
      color: rgba(255,255,255,0.5);
    }
    .sr-evolves-from {
      font-size: 11px;
      color: rgba(255,255,255,0.35);
    }
    .sr-subtype-badge {
      display: inline-block;
      padding: 0.15rem 0.65rem;
      font-size: 11px; font-weight: 500; letter-spacing: 0.08em; text-transform: uppercase;
      background: rgba(255,255,255,0.06);
      border: 1px solid rgba(255,255,255,0.12);
      border-radius: 4px;
      color: rgba(255,255,255,0.55);
    }

    .sr-combat-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      padding-bottom: 0.6rem;
      border-bottom: 1px solid rgba(201,162,39,0.18);
    }
    .sr-hp-badge {
      display: flex; align-items: baseline; gap: 4px;
      padding: 4px 12px;
      font-size: 18px; font-weight: 500;
      color: #4ade80;
      background: rgba(74,222,128,0.1);
      border: 1px solid rgba(74,222,128,0.25);
      border-radius: 8px;
    }
    .sr-combat-pill {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 4px 9px;
      background: rgba(255,255,255,0.04);
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 6px;
    }
    .sr-combat-label {
      font-size: 9px; letter-spacing: 0.12em; text-transform: uppercase;
      color: rgba(240,232,208,0.35);
      margin-right: 2px;
    }
    .sr-combat-value {
      font-size: 11px; font-weight: 500;
      color: rgba(240,232,208,0.65);
    }
    .sr-energy-pip {
      width: 16px; height: 16px;
      object-fit: contain;
      flex-shrink: 0;
    }
    .sr-energy-dot {
      width: 14px; height: 14px;
      border-radius: 50%;
      background: rgba(200,200,200,0.5);
      flex-shrink: 0;
    }
    .sr-energy-dot--colorless {
      background: rgba(200,200,200,0.45);
    }

    .sr-section { display: flex; flex-direction: column; gap: 0.4rem; }
    .sr-section-title {
      margin: 0;
      font-size: 10px; font-weight: 500;
      letter-spacing: 0.22em; text-transform: uppercase;
      color: rgba(201,162,39,0.75);
    }

    .sr-attack-list {
      display: flex; flex-direction: column;
      gap: 0.4rem;
    }
    .sr-attack-card,
    .sr-ability-card {
      width: 100%;
      box-sizing: border-box;
    }
    .sr-attack-card {
      padding: 0.6rem 0.75rem;
      background: rgba(0,0,0,0.25);
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 8px;
    }
    .sr-attack-cost-pips {
      display: flex; align-items: center; gap: 3px;
      margin-bottom: 5px;
    }
    .sr-attack-row {
      display: flex; justify-content: space-between; align-items: baseline;
      gap: 8px;
    }
    .sr-attack-name {
      font-size: 14px; font-weight: 500;
      color: #f0e8d0;
    }
    .sr-attack-dmg {
      font-size: 18px; font-weight: 500;
      flex-shrink: 0;
    }
    .sr-attack-desc {
      margin: 4px 0 0;
      padding-top: 4px;
      border-top: 1px solid rgba(255,255,255,0.05);
      font-size: 12px; line-height: 1.5;
      color: rgba(240,232,208,0.6);
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .sr-ability-card {
      padding: 0.6rem 0.75rem;
      background: rgba(167,139,250,0.07);
      border: 1px solid rgba(167,139,250,0.18);
      border-radius: 8px;
    }
    .sr-ability-header {
      display: flex; align-items: center; justify-content: space-between;
      margin-bottom: 4px;
    }
    .sr-ability-header strong {
      font-size: 13px; font-weight: 500;
      color: #f0e8d0;
    }
    .sr-ability-type-badge {
      font-size: 9px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase;
      padding: 2px 6px;
      background: rgba(167,139,250,0.15);
      border: 1px solid rgba(167,139,250,0.25);
      border-radius: 4px;
      color: #a78bfa;
    }
    .sr-ability-card p {
      margin: 0;
      font-size: 12px; line-height: 1.5;
      color: rgba(255,255,255,0.65);
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .sr-effect-text {
      margin: 0;
      font-size: 13px; line-height: 1.6;
      color: rgba(255,255,255,0.7);
      display: -webkit-box;
      -webkit-line-clamp: 6;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .sr-rules {
      border-left: 2px solid rgba(255,255,255,0.1);
      padding-left: 0.75rem;
    }
    .sr-rules p {
      margin: 0.15rem 0;
      font-size: 11px; line-height: 1.45;
      color: rgba(255,255,255,0.35);
    }

    .sr-energy-type-badge {
      display: inline-flex;
      align-items: center;
      padding: 0.5rem 1.5rem;
      font-size: 1.2rem;
      font-weight: 500;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: #fff;
      background: rgba(255,255,255,0.07);
      border: 2px solid var(--energy-color, rgba(255,255,255,0.2));
      border-radius: 10px;
      align-self: flex-start;
    }

    .sr-energy-flavor {
      font-size: 13px;
      line-height: 1.6;
      color: rgba(255,255,255,0.45);
      font-style: italic;
      margin: 0;
    }

    .sr-energy-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    .sr-mini-badge {
      padding: 3px 9px;
      font-size: 11px; font-weight: 500;
      color: rgba(255,255,255,0.65);
      background: rgba(255,255,255,0.04);
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 6px;
    }

    @media (max-width: 600px) {
      .match-detail-overlay {
        align-items: flex-start;
        padding: 68px 12px 18px;
        overflow-y: auto;
      }

      .match-detail-stage {
        grid-template-columns: minmax(0, 1fr);
        width: min(100%, 440px);
        max-height: none;
      }

      .match-card-shell {
        padding: 12px;
      }

      .match-card-img {
        width: min(220px, 68vw);
        max-height: 42dvh;
      }

      .match-detail-panel {
        max-height: none;
      }

      .match-spec-grid {
        grid-template-columns: 1fr;
      }

      .card-split { flex-direction: column; }
      .split-left {
        width: 100%;
        max-height: 38vh;
        border-right: none;
        border-bottom: 1px solid rgba(255,255,255,0.06);
        padding: 1rem;
      }
      .split-right {
        width: 100%;
        padding: 1rem 1.25rem;
        overflow-y: auto;
      }
    }
  `,
})
export class CardDetailComponent implements AfterViewInit {
  private readonly cardService = inject(CardService);
  private readonly anim = inject(AnimationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly elRef = inject(ElementRef);
  private readonly zone = inject(NgZone);
  private readonly translate = inject(TranslateService);
  private readonly rarityService = inject(RarityService);

  private flotacionTL: gsap.core.Timeline | null = null;
  private glowTL: gsap.core.Timeline | null = null;
  private splitTL: gsap.core.Timeline | null = null;

  /** Cleanups de los listeners de tilt (registrados fuera de la zona de Angular). */
  private tiltCleanups: (() => void)[] = [];

  readonly cardId = input.required<string>();
  readonly displayMode = input<'collection' | 'match' | 'panel' | 'fullscreen' | 'split'>('collection');
  readonly collectionCount = input<number | undefined>(undefined);
  readonly cardName = input<string | undefined>(undefined);
  readonly inPlayPokemon = input<InPlayPokemonDTO | null | undefined>(undefined);

  readonly energyIconUrl = energyIconUrl;

  statusColor(s: string): string {
    switch (s) {
      case 'POISONED': return '#a855f7';
      case 'BURNED': return '#f97316';
      case 'PARALYZED': return '#eab308';
      case 'ASLEEP': return '#6366f1';
      case 'CONFUSED': return '#ec4899';
      default: return '#666';
    }
  }

  statusLabel(s: string): string {
    switch (s) {
      case 'POISONED': return 'PSN';
      case 'BURNED': return 'BRN';
      case 'PARALYZED': return 'PAR';
      case 'ASLEEP': return 'SLP';
      case 'CONFUSED': return 'CNF';
      default: return s.substring(0, 3).toUpperCase();
    }
  }

  readonly close = output<void>();

  @ViewChild('holoCard') holoCardEl?: ElementRef<HTMLElement>;

  card = signal<Card | null>(null);
  isLoading = signal(false);
  error = signal('');
  showCardBack = signal(false);

  @HostListener('document:keydown.escape')
  onEscapeKey() {
    this.close.emit();
  }

  closePanel(event: Event) {
    event.stopPropagation();
    this.showCardBack.set(false);
    this.close.emit();
  }

  scrollToData() {
    const body = this.elRef.nativeElement.querySelector('.panel-scroll-body') as HTMLElement;
    const data = this.elRef.nativeElement.querySelector('.panel-data-section') as HTMLElement;
    if (body && data) {
      const offset = data.getBoundingClientRect().top - body.getBoundingClientRect().top;
      body.scrollTo({ top: body.scrollTop + offset, behavior: 'smooth' });
    }
  }

  scrollToFullscreenData() {
    const body = this.elRef.nativeElement.querySelector('.fullscreen-body') as HTMLElement;
    const data = this.elRef.nativeElement.querySelector('.fullscreen-data') as HTMLElement;
    if (body && data) {
      const offset = data.getBoundingClientRect().top - body.getBoundingClientRect().top;
      body.scrollTo({ top: body.scrollTop + offset, behavior: 'smooth' });
    }
  }

  scrollToSplitData() {
    const right = this.elRef.nativeElement.querySelector('.split-right') as HTMLElement;
    if (right) {
      right.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  constructor() {
    effect(() => {
      if (this.card()) {
        setTimeout(() => this.runEntranceAnim());
      }
    });

    effect(() => {
      const id = this.cardId();
      this.showCardBack.set(false);
      this.loadCard(id);
    });

    effect(() => {
      this.displayMode();
      this.showCardBack.set(false);
    });

    this.translate.onLangChange.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      const id = this.cardId();
      if (id) {
        this.loadCard(id);
      }
    });

    this.destroyRef.onDestroy(() => {
      this.anim.kill(this.flotacionTL);
      this.anim.kill(this.glowTL);
      this.anim.kill(this.splitTL);
      this.detachTiltListeners();
    });
  }

  ngAfterViewInit() {
    if (this.card()) {
      setTimeout(() => this.runEntranceAnim());
    }
  }

  private runEntranceAnim() {
    // Re-engancha los listeners de tilt sobre las cartas ya renderizadas.
    this.attachTiltListeners();

    if (this.displayMode() === 'split') {
      setTimeout(() => this.runSplitCardAnim());
      return;
    }
    const img =
      (this.elRef.nativeElement.querySelector('.fullscreen-card-img') as HTMLElement) ??
      (this.elRef.nativeElement.querySelector('.panel-card-img') as HTMLElement) ??
      (this.elRef.nativeElement.querySelector('.spot-card-img-bare') as HTMLElement);
    if (!img) return;

    this.anim.kill(this.flotacionTL);
    this.anim.kill(this.glowTL);

    img.style.animation = 'none';
    const tl = this.anim.timeline();

    if (this.displayMode() === 'panel' || this.displayMode() === 'fullscreen') {
      tl.fromTo(img,
        { opacity: 0, scale: 0.85, y: 25 },
        { opacity: 1, scale: 1, y: 0, duration: 0.5, ease: 'back.out(1.2)' },
      );
    } else {
      tl.fromTo(img,
        { opacity: 0, scale: 0.8, y: 30 },
        { opacity: 1, scale: 1, y: 0, duration: 0.6, ease: 'back.out(1.2)' },
      );
    }

    tl.call(() => this.startLoops(img));
  }

  private runSplitCardAnim(): void {
    // Estructura única: TODAS las cartas usan la .holo-card (contiene frente + dorso), así ambas
    // caras flotan/escalan juntas y quedan idénticas en tamaño y posición.
    const el = this.holoCardEl?.nativeElement;
    if (!el) return;

    this.anim.kill(this.splitTL);
    this.anim.killTweensOf(el);

    this.anim.set(el, {
      opacity: 0,
      scale: 0.85,
      rotateY: 15,
      transformOrigin: 'center center',
    });

    const tl = this.anim.timeline();
    tl.to(el, {
      opacity: 1,
      scale: 1,
      rotateY: 0,
      duration: 0.6,
      ease: 'back.out(1.4)',
    });

    tl.to(el, {
      y: -10,
      duration: 2.5,
      ease: 'sine.inOut',
      yoyo: true,
      repeat: -1,
    }, '+=0.1');

    // Glow/sombra estático con box-shadow (NO filter: filter aplana el contexto preserve-3d y
    // rompería el flip del dorso). box-shadow respeta el border-radius de la carta.
    const rarityColor = el.style.getPropertyValue('--rarity-color') || 'rgba(255,255,255,0.4)';
    this.anim.set(el, {
      boxShadow: `0 0 22px ${rarityColor}, 0 8px 16px rgba(0,0,0,0.55)`,
    });

    this.splitTL = tl;
  }

  private startLoops(img: HTMLElement) {
    const wrap = img.parentElement as HTMLElement;
    if (!wrap) return;
    this.flotacionTL = this.anim.timeline();
    this.flotacionTL.to(wrap, {
      '--float-offset': '-6px', duration: 3, ease: 'sine.inOut',
      repeat: -1, yoyo: true,
    });
  }

  /**
   * Engancha el tilt de inspección (y el movimiento del holo en cartas EX) directamente
   * sobre los `.spot-card-tilt-wrap` ya renderizados. Los listeners corren FUERA de la zona
   * de Angular (sin disparar change-detection por cada mousemove), las escrituras al DOM se
   * coalescen con requestAnimationFrame (1 por frame) y el rect se cachea por sesión de hover.
   * El efecto visual es idéntico al de los handlers anteriores.
   */
  private attachTiltListeners(): void {
    this.detachTiltListeners();

    this.zone.runOutsideAngular(() => {
      const wraps = this.elRef.nativeElement.querySelectorAll(
        '.spot-card-tilt-wrap',
      ) as NodeListOf<HTMLElement>;

      // El giro 360° por arrastre sólo se habilita en el detalle (split).
      const dragEnabled = this.displayMode() === 'split';
      const DRAG_SENSITIVITY = 0.5; // grados por píxel arrastrado

      wraps.forEach((wrap) => {
        const holo = wrap.querySelector('.holo-card') as HTMLElement | null;
        let rect: DOMRect | null = null;
        let rafId = 0;
        let lastX = 0;
        let lastY = 0;
        let frame = 0;
        // Rotación acumulada por arrastre (persiste tras soltar). El tilt de hover se suma encima.
        let baseRotX = 0;
        let baseRotY = 0;
        let hovering = false;
        let dragging = false;
        let dragPrevX = 0;
        let dragPrevY = 0;

        const apply = (): void => {
          rafId = 0;
          if (!rect) return;
          const px = (lastX - rect.left) / rect.width;
          const py = (lastY - rect.top) / rect.height;

          // Tilt suave de hover (±12°), que se suma a la rotación de arrastre. Transform puro.
          const tiltX = hovering ? (py - 0.5) * -12 : 0;
          const tiltY = hovering ? (px - 0.5) * 12 : 0;
          const scale = hovering ? 1.03 : 1;
          // En split la perspectiva la da la escena (.split-card-scene) para que el flip 3D del
          // dorso funcione; en el resto va inline en el propio transform.
          const persp = dragEnabled ? '' : 'perspective(1000px) ';
          wrap.style.transform =
            `${persp}rotateY(${(baseRotY + tiltY).toFixed(1)}deg) ` +
            `rotateX(${(baseRotX + tiltX).toFixed(1)}deg) scale(${scale})`;

          // El holo cambia background-position → fuerza repaint de una capa con blend+filter+máscara.
          // Se actualiza a ~30fps (1 de cada 2 frames): imperceptible en la iridiscencia, mitad de paint.
          if (holo) {
            const active = hovering || dragging;
            if (active && (frame++ & 1) === 0) {
              const pxPct = Math.min(Math.max(px * 100, 0), 100);
              const pyPct = Math.min(Math.max(py * 100, 0), 100);
              const fromCenter = Math.min(Math.hypot(px - 0.5, py - 0.5) / 0.5, 1);
              holo.style.setProperty('--pointer-x', `${pxPct.toFixed(1)}%`);
              holo.style.setProperty('--pointer-y', `${pyPct.toFixed(1)}%`);
              holo.style.setProperty('--pointer-from-left', Math.min(Math.max(px, 0), 1).toFixed(2));
              holo.style.setProperty('--pointer-from-top', Math.min(Math.max(py, 0), 1).toFixed(2));
              holo.style.setProperty('--pointer-from-center', fromCenter.toFixed(2));
              holo.style.setProperty('--background-x', `${(37 + (pxPct / 100) * 26).toFixed(1)}%`);
              holo.style.setProperty('--background-y', `${(33 + (pyPct / 100) * 34).toFixed(1)}%`);
              holo.style.setProperty('--card-opacity', '1');
            } else if (!active) {
              holo.style.setProperty('--card-opacity', '0');
              holo.style.setProperty('--pointer-from-center', '0');
              holo.style.setProperty('--background-x', '50%');
              holo.style.setProperty('--background-y', '50%');
            }
          }
        };

        const schedule = (): void => {
          if (!rafId) rafId = requestAnimationFrame(apply);
        };

        const onMove = (event: MouseEvent): void => {
          if (dragging || this.showCardBack()) return;
          hovering = true;
          if (!rect) rect = wrap.getBoundingClientRect();
          lastX = event.clientX;
          lastY = event.clientY;
          schedule();
        };

        const onLeave = (): void => {
          if (dragging) return;
          hovering = false;
          schedule();
        };

        // ── Arrastre para girar 360° (sólo split) ──
        const onDragMove = (event: MouseEvent): void => {
          baseRotY += (event.clientX - dragPrevX) * DRAG_SENSITIVITY;
          baseRotX -= (event.clientY - dragPrevY) * DRAG_SENSITIVITY;
          dragPrevX = event.clientX;
          dragPrevY = event.clientY;
          lastX = event.clientX;
          lastY = event.clientY;
          schedule();
        };

        const onUp = (): void => {
          dragging = false;
          wrap.style.cursor = 'grab';
          window.removeEventListener('mousemove', onDragMove);
          window.removeEventListener('mouseup', onUp);
          // Al soltar, la carta vuelve suavemente a su frente (rotación 360 acumulada → 0).
          baseRotX = 0;
          baseRotY = 0;
          wrap.style.transition = 'transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1)';
          window.setTimeout(() => { wrap.style.transition = ''; }, 480);
          schedule();
        };

        const onDown = (event: MouseEvent): void => {
          if (this.showCardBack()) return;
          dragging = true;
          hovering = false; // sin tilt mientras se arrastra
          wrap.style.transition = ''; // arrastre instantáneo (corta cualquier retorno en curso)
          dragPrevX = event.clientX;
          dragPrevY = event.clientY;
          if (!rect) rect = wrap.getBoundingClientRect();
          wrap.style.cursor = 'grabbing';
          window.addEventListener('mousemove', onDragMove);
          window.addEventListener('mouseup', onUp);
          event.preventDefault();
        };

        // Doble click: vuelve al frente con una transición suave.
        const onDblClick = (): void => {
          baseRotX = 0;
          baseRotY = 0;
          wrap.style.transition = 'transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1)';
          schedule();
          window.setTimeout(() => { wrap.style.transition = ''; }, 480);
        };

        wrap.addEventListener('mousemove', onMove);
        wrap.addEventListener('mouseleave', onLeave);
        if (dragEnabled) {
          wrap.addEventListener('mousedown', onDown);
          wrap.addEventListener('dblclick', onDblClick);
          wrap.style.cursor = 'grab';
        }

        this.tiltCleanups.push(() => {
          wrap.removeEventListener('mousemove', onMove);
          wrap.removeEventListener('mouseleave', onLeave);
          wrap.removeEventListener('mousedown', onDown);
          wrap.removeEventListener('dblclick', onDblClick);
          window.removeEventListener('mousemove', onDragMove);
          window.removeEventListener('mouseup', onUp);
          if (rafId) cancelAnimationFrame(rafId);
        });
      });
    });
  }

  private detachTiltListeners(): void {
    this.tiltCleanups.forEach((fn) => fn());
    this.tiltCleanups = [];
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
    if (r.includes('holo') && r.includes('ex')) return 'legendary';
    if (r.includes('ultra') || r.includes('full art')) return 'epic';
    if (r.includes('rare holo') || r.includes('holo')) return 'holo';
    if (r.includes('rare')) return 'rare';
    if (r.includes('uncommon')) return 'uncommon';
    return 'common';
  }

  rarityColor(rk: string): string { return RARITY_COLORS[rk] ?? RARITY_COLORS['common']; }
  rarityGlow(rk: string): string  { return RARITY_GLOWS[rk]  ?? RARITY_GLOWS['common']; }
  rarityLabel(rarity: string): string { return this.rarityService.getLabel(rarity); }
  hasShimmer(rk: string): boolean { return ['rare','epic','holo','legendary'].includes(rk); }
  hasCosmos(rk: string): boolean  { return ['epic','holo','legendary'].includes(rk); }

  private static readonly ENERGY_ICON_MAP: Record<string, string> = {
    'Fire':      'fire_energy_card_vector_symbol_by_biochao_dezrx2m',
    'Water':     'water_energy_card_vector_symbol_by_biochao_dezrx5f',
    'Grass':     'grass_energy_card_vector_symbol_by_biochao_dezrx3b',
    'Lightning': 'electric_energy_card_vector_symbol_by_biochao_dezrx16',
    'Psychic':   'psychic_energy_card_vector_symbol_by_biochao_dezrx4c',
    'Fighting':  'fighting_energy_card_vector_symbol_by_biochao_dezrx1z',
    'Darkness':  'dark_energy_card_vector_symbol_by_biochao_dezrx06',
    'Metal':     'steel_energy_card_vector_symbol_by_biochao_dezrx4z',
    'Fairy':     'fairy_energy_card_vector_symbol_by_biochao_dezrx1n',
    'Colorless': 'colorless_energy_card_vector_symbol_by_biochao_dezrwzj',
  };

  private static readonly ENERGY_COLOR_MAP: Record<string, string> = {
    'Fire':      '#ef4444',
    'Water':     '#3b82f6',
    'Grass':     '#22c55e',
    'Lightning': '#eab308',
    'Psychic':   '#a855f7',
    'Fighting':  '#b45309',
    'Darkness':  '#6b7280',
    'Metal':     '#94a3b8',
    'Fairy':     '#ec4899',
    'Colorless': '#d1d5db',
  };

  energyIcon(type: string): string | null {
    return CardDetailComponent.ENERGY_ICON_MAP[type] ?? null;
  }

  energyColor(type: string): string {
    return CardDetailComponent.ENERGY_COLOR_MAP[type] ?? 'rgba(200,200,200,0.5)';
  }

  formatTypeLine(card: Card): string {
    const parts: string[] = [];
    const st = card.supertype;
    if (isPokemonSupertype(st)) {
      parts.push(this.translate.instant('POKEDEX.FILTER.POKEMON'));
      if (card.subtypes?.length) parts.push(card.subtypes.map(s => this.translatedSubtype(s)).join(' / '));
      if (card.types?.length) parts.push(card.types.map(t => this.translatedType(t)).join(' • '));
    } else if (st === 'Trainer') {
      parts.push(this.translate.instant('POKEDEX.FILTER.TRAINER'));
      if (card.subtypes?.length) parts.push(card.subtypes.map(s => this.translatedSubtype(s)).join(' / '));
    } else if (st === 'Energy') {
      parts.push(this.translate.instant('POKEDEX.FILTER.ENERGY'));
      if (card.subtypes?.length) parts.push(card.subtypes.map(s => this.translatedSubtype(s)).join(' / '));
    }
    return parts.join(' — ') || '';
  }

  translatedSubtype(subtype: string): string {
    const key = `POKEDEX.SUBTYPES_LIST.${subtype.toUpperCase().replace(/É/g, 'E').replace(/[\s-]+/g, '_')}`;
    const translated = this.translate.instant(key);
    return translated !== key ? translated : subtype;
  }

  translatedTypes(types: string[] | undefined): string {
    if (!types || !types.length) return '';
    return types.map(t => this.translate.instant(`POKEDEX.TYPES_LIST.${t.toUpperCase()}`)).join(', ');
  }

  translatedType(type: string): string {
    const key = `POKEDEX.TYPES_LIST.${type.toUpperCase()}`;
    const translated = this.translate.instant(key);
    return translated !== key ? translated : type;
  }

  translatedRetreatCost(costs: string[] | undefined): string {
    if (!costs || !costs.length) return '-';
    return costs.map(c => this.translate.instant(`POKEDEX.TYPES_LIST.${c.toUpperCase()}`)).join(', ');
  }

  isPokemon(card: Card): boolean {
    return isPokemonSupertype(card.supertype);
  }

  showRulesInPanel(card: Card): boolean {
    return !!card.rules?.length;
  }

  translatedAttackName(card: Card, index: number, fallback: string): string {
    return this.translatedCardText(card, `ATTACKS.${index}.NAME`, fallback);
  }

  translatedAttackText(card: Card, index: number, fallback: string): string {
    return this.translatedCardText(card, `ATTACKS.${index}.TEXT`, fallback);
  }

  translatedAbilityName(card: Card, index: number, fallback: string): string {
    return this.translatedCardText(card, `ABILITIES.${index}.NAME`, fallback);
  }

  translatedAbilityText(card: Card, index: number, fallback: string): string {
    return this.translatedCardText(card, `ABILITIES.${index}.TEXT`, fallback);
  }

  translatedAbilityType(card: Card, index: number, fallback?: string): string {
    return this.translatedCardText(card, `ABILITIES.${index}.TYPE`, fallback || this.translate.instant('POKEDEX.DETAIL.ABILITY'));
  }

  translatedRule(card: Card, index: number, fallback: string): string {
    return this.translatedCardText(card, `RULES.${index}`, fallback);
  }

  formatList(values?: string[]): string {
    return values?.length ? values.join(', ') : this.translate.instant('COMMON.NONE');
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

  private translatedCardText(card: Card, path: string, fallback: string): string {
    const key = `CARD_TEXT.${this.cardTextId(card)}.${path}`;
    const translated = this.translate.instant(key);
    return translated && translated !== key ? translated : fallback;
  }

  private cardTextId(card: Card): string {
    return (card.cardId || card.id).toUpperCase().replace(/-/g, '_');
  }

  /** Las cartas EX reciben el holograma (con o sin máscara). */
  isHoloEX(card: Card): boolean {
    return card.subtypes?.includes('EX') === true;
  }

  /** Efectos holo especiales por id de carta (rareza forzada, fuera de la lógica EX). */
  private static readonly HOLO_FX: Record<string, string> = {
    'xy1-42': 'rare holo',   // Pikachu → holofoil rare clásico (regular-holo)
  };

  /**
   * Rareza (data-rarity) con la que se pinta el holo de esta carta, o null si no lleva holo.
   * Las EX usan su rareza real; las cartas con efecto especial usan su hook dedicado.
   */
  holoRarity(card: Card): string | null {
    const fx = CardDetailComponent.HOLO_FX[card.id] ?? CardDetailComponent.HOLO_FX[card.cardId ?? ''];
    if (fx) return fx;
    if (this.isHoloEX(card)) return (card.rarity || '').toLowerCase();
    return null;
  }

  /**
   * data-rarity con el que se pinta la carta en la estructura única. Si lleva holo asignado
   * (EX o HOLO_FX), devuelve su rareza holo; si NO, devuelve "basic" (inerte: no matchea ningún
   * selector holo → shine apagado). NO se usa la rareza real porque, p. ej., "rare holo" sin
   * máscara matchearía el regular-holo y se prendería el efecto donde no corresponde.
   */
  cardDataRarity(card: Card): string {
    return this.holoRarity(card) ?? 'basic';
  }

  /** Máscaras de holo por id de carta (silueta: blanco = donde se ve el holo). */
  private static readonly HOLO_MASKS: Record<string, string> = {
    'xy1-1':   'custom-cards/pokemon-ex/xy1-1_mask.png',
    'xy1-42':  'custom-cards/pokemon-ex/xy1-42_mask.png',
    'xy1-2':   'custom-cards/pokemon-ex/xy1-2_mask.png',
    'xy1-29':  'custom-cards/pokemon-ex/xy1-29_mask.png',
    'xy1-30':  'custom-cards/pokemon-ex/xy1-30_mask.png',
    'xy1-46':  'custom-cards/pokemon-ex/xy1-46_mask.png',
    'xy1-79':  'custom-cards/pokemon-ex/xy1-79_mask.png',
    'xy1-80':  'custom-cards/pokemon-ex/xy1-80_mask.png',
    'xy1-97':  'custom-cards/pokemon-ex/xy1-97_mask.png',
    'xy1-141': 'custom-cards/pokemon-ex/xy1-141_mask.png',
    'xy1-143': 'custom-cards/pokemon-ex/xy1-143_mask.png',
    'xy1-142': 'custom-cards/pokemon-ex/xy1-142_mask.png',
    'xy1-144': 'custom-cards/pokemon-ex/xy1-144_mask.png',
    'xy1-145': 'custom-cards/pokemon-ex/xy1-145_mask.png',
    'xy1-146': 'custom-cards/pokemon-ex/xy1-146_mask.png',
  };

  /** Devuelve la URL de la máscara holo para la carta, o null si no tiene. */
  holoMask(card: Card): string | null {
    return CardDetailComponent.HOLO_MASKS[card.id]
      ?? CardDetailComponent.HOLO_MASKS[card.cardId ?? '']
      ?? null;
  }
}
