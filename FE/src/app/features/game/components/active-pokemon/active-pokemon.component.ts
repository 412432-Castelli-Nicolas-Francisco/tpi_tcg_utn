import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  effect,
  inject,
  input,
  OnDestroy,
  output,
  signal,
} from '@angular/core';
import { CdkDrag, CdkDragDrop, CdkDropList } from '@angular/cdk/drag-drop';
import { TranslateService } from '@ngx-translate/core';
import { gsap } from 'gsap';
import { AttachedEnergySummary, InPlayPokemonDTO, StatusCondition } from '../../game-board/game.models';
import { AttackDeclaredVM, DamageEventVM, HealEventVM, KoEventVM, StatusAppliedVM, StatusTickVM } from '../../game-board/websocket.service';
import { Card } from '../../../../shared/models/card.models';
import { energyIconUrl } from '../../utils/energy-icon.utils';
import { AttachedEnergyPipComponent } from '../attached-energy-pip/attached-energy-pip.component';

const TYPE_ICON: Record<string, string> = {
  Fire: '🔥', Water: '💧', Grass: '🌿', Lightning: '⚡',
  Psychic: '🔮', Fighting: '👊', Darkness: '🌑', Metal: '⚙',
  Dragon: '🐉', Fairy: '✨', Colorless: '◎',
};


const STATUS_LABEL: Record<StatusCondition, string> = {
  [StatusCondition.POISONED]: 'PSN',
  [StatusCondition.BURNED]: 'BRN',
  [StatusCondition.PARALYZED]: 'PAR',
  [StatusCondition.ASLEEP]: 'SLP',
  [StatusCondition.CONFUSED]: 'CNF',
};

const STATUS_COLOR: Record<StatusCondition, string> = {
  [StatusCondition.POISONED]: '#a855f7',
  [StatusCondition.BURNED]: '#f97316',
  [StatusCondition.PARALYZED]: '#eab308',
  [StatusCondition.ASLEEP]: '#6366f1',
  [StatusCondition.CONFUSED]: '#ec4899',
};

/**
 * Active-spot card rendered inside the arena oval.
 * Larger than bench cards, shows HP badge (top), energies, status,
 * damage counter (right side), and optional selected / glow state.
 *
 * Inputs:
 *   pokemon   — the in-play Pokémon or null (shows empty slot)
 *   side      — 'player' | 'opponent'  — controls border glow colour
 *   selected  — true when the player has tapped their own active
 */
@Component({
  selector: 'app-active-pokemon',
  standalone: true,
  imports: [CdkDropList, AttachedEnergyPipComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (displayPokemon(); as p) {
      <div
        cdkDropList
        [id]="dropListId()"
        [cdkDropListDisabled]="!dropEnabled()"
        [cdkDropListConnectedTo]="dropEnabled() ? connectedLists() : []"
        [cdkDropListEnterPredicate]="dropEnterPredicate"
        (cdkDropListDropped)="onDrop($event)"
        class="active-card-stack"
        [class.active-card-stack--hovered]="hovered()"
        [class.active-card-stack--landing]="landing()"
        [class.active-card-stack--suppress-hover-lift]="suppressHoverLift()"
        [class.side-player]="side() === 'player'"
        [class.side-opponent]="side() === 'opponent'"
        [class.drop-enabled]="dropEnabled()"
        (click)="onSelect(p)"
        (contextmenu)="onCardContextMenu($event, p)"
        (pointerenter)="onPointerEnter($event)"
        (pointermove)="onPointerMove($event)"
        (pointerleave)="onPointerLeave()"
        (pointercancel)="onPointerLeave()"
        [attr.aria-label]="faceDown() ? 'Pokémon boca abajo' : p.name + ' ' + p.currentHp + '/' + p.maxHp + ' HP'"
        role="button"
        [attr.tabindex]="faceDown() ? -1 : 0"
        (keydown.enter)="onSelect(p)"
        (keydown.space)="onSelect(p)"
      >
        <div
          class="active-card"
          [class.selected]="selected()"
          [class.is-koing]="koing()"
          [class.is-attacking]="attacking()"
          [class.side-player]="side() === 'player'"
          [class.side-opponent]="side() === 'opponent'"
          [class.is-hit]="hitVisible()"
          [class.active-card--landing]="landing()"
          [class.active-card--face-down]="faceDown()"
          [class.active-card--revealing]="revealing()"
          [attr.data-tooltip]="faceDown() ? null : activeTooltip(p)"
        >
          <!-- Card image -->
          @if (!imageError()) {
            <img
              class="card-img"
              [src]="cardImageUrl(p)"
              [alt]="p.name"
              loading="eager"
              draggable="false"
              (error)="imageError.set(true)"
            />
          } @else {
            <div class="card-back">
              <span class="card-back-name">{{ p.name }}</span>
            </div>
          }

          <div
            class="hp-corner"
            [class.hp-low]="hpPercent(p) <= 25"
            [class.hp-mid]="hpPercent(p) <= 50 && hpPercent(p) > 25"
            [class.hp-corner--damage]="hpAnimating()"
          >
            <span class="hp-corner__label">HP</span>
            <span class="hp-corner__value">{{ displayedHp() ?? p.currentHp }}/{{ p.maxHp }}</span>
          </div>

          <!-- Damage counter (right side arrow badge), only when damage > 0 -->
          @if (p.damage > 0) {
            <div class="damage-badge">
              <span class="damage-badge__arrow">▼</span>
              <span class="damage-badge__val">{{ p.damage }}</span>
            </div>
          }

          <!-- Attached energies (bottom-left row) -->
          @if (p.attachedEnergies.length > 0) {
            <div class="energies">
              @if (energySummaries().length > 0) {
                @for (s of energySummaries(); track $index) {
                  <app-attached-energy-pip [summary]="s" />
                }
              } @else {
                @for (e of p.attachedEnergies; track $index) {
                  <span class="energy-pip" [title]="e">
                    <img
                      class="energy-pip__icon"
                      [src]="energyIconUrl(e)"
                      alt=""
                      draggable="false"
                    />
                  </span>
                }
              }
            </div>
          }

          <!-- Status conditions (bottom-right) -->
          @if (p.statusConditions.length > 0) {
            <div class="statuses">
              @for (s of p.statusConditions; track s) {
                <span class="status-chip" [style.background-color]="statusColor(s)">{{ statusLabel(s) }}</span>
              }
            </div>
          }

          <!-- EX / Mega / Tool badges -->
          @if (p.ex)   { <span class="badge badge--ex">EX</span> }
          @if (p.mega) { <span class="badge badge--mega">M</span> }
          @if (p.attachedTool) {
            <span class="badge badge--tool" [title]="toolName(p.attachedTool)">
              <span aria-hidden="true">🔧</span> {{ toolName(p.attachedTool) }}
            </span>
          }

          @if (faceDown() || revealing()) {
            <img
              class="setup-card-back"
              [class.setup-card-back--revealing]="revealing()"
              src="/card-back.png"
              alt="Carta de Pokémon boca abajo"
              draggable="false"
            />
          }

          @if (side() === 'player' && selected() && attacksEnabled() && p.attacks.length > 0) {
            <div class="attack-tray" role="group" aria-label="Available attacks">
              @for (attack of p.attacks; track attack.name) {
                <button
                  type="button"
                  class="attack-chip"
                  [disabled]="firstTurnAttackBlocked() || actionLocked()"
                  [attr.aria-disabled]="firstTurnAttackBlocked() || actionLocked()"
                  [attr.aria-busy]="actionLocked()"
                  [title]="firstTurnAttackBlocked() ? 'Cannot attack on the first turn' : attack.text || attack.name"
                  (click)="onAttackClick($event, attack.name)"
                  (keydown.enter)="$event.stopPropagation()"
                  (keydown.space)="$event.stopPropagation()"
                >
                  <span class="attack-chip__main">
                    <span class="attack-chip__name">{{ attack.name }}</span>
                    <span class="attack-chip__cost" aria-label="Energy cost">
                      @for (cost of attack.cost; track $index) {
                        <span class="attack-chip__energy" [title]="cost">{{ typeIcon(cost) }}</span>
                      }
                    </span>
                  </span>
                  <span class="attack-chip__damage">{{ attack.baseDamage > 0 ? attack.baseDamage : '—' }}</span>
                </button>
              }
            </div>
          }

          <!-- KO white flash overlay -->
          @if (koing()) {
            <div class="ko-flash"></div>
            <div class="ko-text">KO!</div>
          }

          <!-- Damage floater (-XX) shown for ~900ms after a hit -->
          @if (hitVisible(); as h) {
            @if (h.selfDamage) {
              <div class="self-hit-tint" [attr.data-cause]="h.selfDamageCause"></div>
            }
            <div class="damage-floater"
                 [class.damage-floater--weak]="h.weaknessApplied"
                 [class.damage-floater--resist]="h.resistanceApplied"
                 [class.damage-floater--self]="h.selfDamage"
                 [attr.data-cause]="h.selfDamage ? h.selfDamageCause : null">
              -{{ h.finalDamage }}
              @if (h.weaknessApplied) { <span class="dmg-tag">×2</span> }
              @if (h.resistanceApplied) { <span class="dmg-tag">−20</span> }
              @if (h.selfDamage) { <span class="dmg-tag dmg-tag--self">{{ selfDamageTag(h.selfDamageCause) }}</span> }
            </div>
          }

          <!-- Status tick floater (POISONED purple / BURNED orange) -->
          @if (statusTickVisible(); as s) {
            <div class="status-tick-tint" [attr.data-source]="s.source"></div>
            <div class="status-floater" [attr.data-source]="s.source">
              <span class="status-floater__src">{{ s.source === 'POISONED' ? 'PSN' : 'BRN' }}</span>
              -{{ s.amount }}
            </div>
          }

          <!-- Heal aura + "+N" floater (POKEMON_HEALED) -->
          @if (healVisible(); as hv) {
            <div class="heal-aura"></div>
            <div class="heal-floater">+{{ hv.amount }}</div>
            <div class="heal-sparkle heal-sparkle--a">✦</div>
            <div class="heal-sparkle heal-sparkle--b">✦</div>
            <div class="heal-sparkle heal-sparkle--c">✦</div>
          }

          <!-- Status APPLIED announce (covers all 5 conditions) -->
          @if (statusAppliedVisible(); as sa) {
            <div class="status-applied-tint" [attr.data-cond]="sa.condition"></div>
            <div class="status-applied-banner" [attr.data-cond]="sa.condition">
              <span class="status-applied-banner__tag">{{ statusTag(sa.condition) }}</span>
              <span class="status-applied-banner__txt">{{ sa.condition }}!</span>
            </div>
          }
        </div>

        <!-- HP progress bar (top, full width) -->
        <div class="hp-bar-track">
          <div
            class="hp-bar-fill"
            [style.width.%]="hpPercent(p)"
            [style.background-color]="hpColor(p)"
          ></div>
        </div>
      </div>

    } @else {
      <!-- Empty active slot — styled per side -->
      <div
        cdkDropList
        [id]="dropListId()"
        [cdkDropListDisabled]="!dropEnabled()"
        [cdkDropListConnectedTo]="dropEnabled() ? connectedLists() : []"
        [cdkDropListEnterPredicate]="dropEnterPredicate"
        (cdkDropListDropped)="onDrop($event)"
        class="active-empty"
        [class.side-player]="side() === 'player'"
        [class.side-opponent]="side() === 'opponent'"
        [class.drop-enabled]="dropEnabled()"
        [class.active-empty--landing]="landing()"
        aria-label="Empty active spot"
      >
        <span class="active-empty__label">Active</span>
      </div>
    }
  `,
  styles: [`
    .active-card--face-down { cursor: default; }
    .active-card--face-down > :not(.setup-card-back) { visibility: hidden; }
    .active-card--revealing {
      animation: setup-card-flip 680ms cubic-bezier(.2, .75, .25, 1) both;
      transform-style: preserve-3d;
    }
    .setup-card-back {
      position: absolute;
      inset: 0;
      z-index: 100;
      width: 100%;
      height: 100%;
      object-fit: cover;
      border-radius: inherit;
      pointer-events: auto;
      backface-visibility: hidden;
      -webkit-backface-visibility: hidden;
    }
    .setup-card-back--revealing {
      animation: setup-card-back-hide 680ms step-end both;
      pointer-events: none;
    }
    @keyframes setup-card-flip {
      0% { transform: perspective(900px) rotateY(0deg); }
      50% { transform: perspective(900px) rotateY(-90deg) scale(.98); }
      100% { transform: perspective(900px) rotateY(0deg); }
    }
    @keyframes setup-card-back-hide {
      0%, 49% { visibility: visible; }
      50%, 100% { visibility: hidden; }
    }
    @media (prefers-reduced-motion: reduce) {
      .active-card--revealing,
      .setup-card-back--revealing { animation-duration: 1ms; }
    }
    :host { display: block; }

    .active-card-stack {
      position: relative;
      width: 100%;
      padding: 18px;
      margin: -18px;
      box-sizing: content-box;
      cursor: pointer;
      user-select: none;
      outline: none;
    }
    .active-card-stack * { cursor: inherit; }

    /* ── Card shell ──────────────────────────────────────────────────── */
    .active-card {
      position: relative;
      width: 100%;
      aspect-ratio: 2.5 / 3.5;
      border-radius: 10px;
      overflow: visible;
      background: #111827;
      border: 0;
      --active-hover-y: 0px;
      --active-hover-scale: 1;
      transition: box-shadow .35s ease, filter .15s ease;
      will-change: transform;
    }
    .active-card::before {
      content: attr(data-tooltip);
      position: absolute;
      left: 50%;
      bottom: calc(100% + 9px);
      width: max-content;
      max-width: 250px;
      transform: translate(-50%, 8px);
      padding: 7px 9px;
      border: 1px solid rgba(251, 191, 36, .65);
      border-radius: 6px;
      background: rgba(8, 13, 28, .96);
      color: #f8fafc;
      font-size: .68rem;
      font-weight: 600;
      line-height: 1.25;
      text-align: center;
      box-shadow: 0 10px 24px rgba(0,0,0,.55), 0 0 12px rgba(251,191,36,.18);
      opacity: 0;
      pointer-events: none;
      transition: opacity .14s ease, transform .14s ease;
      white-space: normal;
      z-index: 30;
    }
    .active-card-stack--hovered .active-card::before,
    .active-card-stack:focus-visible .active-card::before {
      opacity: 1;
      transform: translate(-50%, 0);
    }

    /* Side-specific depth. Keep the card itself in 2D: the board already has
       perspective, and a second rotateX/perspective on the card makes browser
       hit-testing drift from the visible pixels and rasterizes the image blurry. */
    .active-card.side-player {
      /* --evolve-lift-y is tweened by EvolutionOverlayService during evolutions. */
      transform:
        translateY(calc(var(--evolve-lift-y, 0px) + var(--active-hover-y)))
        scale(var(--active-hover-scale));
      box-shadow:
        0 4px 0 rgba(0,0,0,.66),
        0 12px 26px -2px rgba(0,0,0,.68),
        0 24px 44px -8px rgba(0,0,0,.45),
        0 36px 60px -14px rgba(0,0,0,.30);
      animation: active-breathe 2.8s ease-in-out infinite;
    }
    .active-card.side-opponent {
      transform:
        translateY(calc((var(--active-hover-y) * -1) + var(--evolve-lift-y, 0px)))
        scale(var(--active-hover-scale));
      box-shadow:
        0 -4px 0 rgba(0,0,0,.62),
        0 -12px 24px -2px rgba(0,0,0,.60),
        0 -22px 40px -8px rgba(0,0,0,.40),
        0 -34px 56px -14px rgba(0,0,0,.26);
      animation: active-breathe 3.2s ease-in-out infinite;
    }
    .active-card.is-hit { animation: hit-shake .55s ease-out; }

    /* Breathing: animates only the outer glow; thickness layers stay constant */
    @keyframes active-breathe {
      0%, 100% { box-shadow:
        0 3px 0 rgba(0,0,0,.62),
        0 9px 22px rgba(0,0,0,.58),
        0 18px 34px rgba(0,0,0,.32); }
      50%       { box-shadow:
        0 4px 0 rgba(0,0,0,.66),
        0 12px 28px rgba(0,0,0,.62),
        0 24px 44px rgba(0,0,0,.36); }
    }

    /* Stop breathing while selected; hit-shake/ko/attacking take priority via their own !important or higher-specificity rules */
    .active-card.selected.side-player:not(.is-koing):not(.is-hit) { animation: none; }

    @media (prefers-reduced-motion: reduce) {
      .active-card.side-player, .active-card.side-opponent { animation: none; }
    }

    /* Highlight when player taps their own active. translateY var so the
       EvolutionOverlay lift composes if the active is selected at tap-time. */
    .active-card.selected.side-player {
      --active-hover-y: 0px;
      --active-hover-scale: 1;
      box-shadow:
        0 4px 0 rgba(0,0,0,.66),
        0 12px 28px -2px rgba(0,0,0,.68),
        0 0 0 3px rgba(251, 191, 36, .62),
        0 0 24px rgba(251, 191, 36, .32);
    }

    /* Hover lift is driven by pointer events + GSAP. The stack includes
       padding so the lifted/scaled visual card remains inside the hit target. */
    .active-card-stack--hovered:not(.active-card-stack--suppress-hover-lift) .active-card:not(.is-hit):not(.is-koing):not(.is-attacking) {
      z-index: 10;
    }
    .active-card-stack:focus-visible .active-card { outline: 2px solid #fff; outline-offset: 3px; }
    .active-card-stack.drop-enabled.cdk-drop-list-dragging .active-card,
    .active-empty.drop-enabled.cdk-drop-list-dragging {
      border-color: #fbbf24;
      box-shadow: 0 0 20px rgba(251,191,36,.65), 0 0 0 1px #fbbf24 inset;
    }
    .active-card-stack.drop-enabled.cdk-drop-list-receiving .active-card,
    .active-empty.drop-enabled.cdk-drop-list-receiving {
      filter: brightness(1.1);
    }

    /* ── Card image ─────────────────────────────────────────────────── */
    .card-img {
      position: absolute; inset: 0;
      width: 100%; height: 100%;
      object-fit: cover;
      border-radius: 7px;
      overflow: hidden;
      pointer-events: none;
      user-select: none;
      -webkit-user-drag: none;
    }

    .card-back {
      position: absolute; inset: 0;
      background: #05070c url('/card-back.png') center / cover no-repeat;
      display: flex; align-items: center; justify-content: center;
      border-radius: 7px;
    }
    .card-back::before {
      content: '';
      position: absolute; inset: 8px;
      border: 1px solid rgba(255,255,255,0.12);
      border-radius: 4px;
    }
    .card-back-name {
      font-size: .65rem; color: rgba(255,255,255,0.55);
      text-align: center; padding: 4px;
    }

    /* ── Numeric HP incorporated into the card face ─────────────────── */
    .hp-corner {
      position: absolute;
      top: 8px;
      right: 8px;
      display: inline-flex;
      align-items: baseline;
      gap: 3px;
      max-width: calc(100% - 16px);
      padding: 3px 7px;
      border: 1px solid rgba(255, 255, 255, .55);
      border-radius: 6px;
      background: linear-gradient(180deg, rgba(248, 250, 252, .96), rgba(203, 213, 225, .92));
      color: #111827;
      font-weight: 700;
      line-height: 1;
      box-shadow:
        0 2px 6px rgba(0, 0, 0, .42),
        0 0 0 1px rgba(15, 23, 42, .18) inset;
      pointer-events: none;
      z-index: 4;
      transform-origin: 100% 0%;
      transition:
        transform .25s cubic-bezier(.34,1.56,.64,1),
        background .25s ease-out,
        color .25s ease-out,
        border-color .25s ease-out,
        box-shadow .25s ease-out;
    }
    .hp-corner.hp-mid {
      background: linear-gradient(180deg, rgba(254, 243, 199, .98), rgba(251, 191, 36, .93));
      border-color: rgba(255, 255, 255, .42);
    }
    .hp-corner.hp-low {
      background: linear-gradient(180deg, rgba(248, 113, 113, .98), rgba(185, 28, 28, .94));
      color: #fff;
      border-color: rgba(254, 202, 202, .68);
    }
    .hp-corner__label {
      font-size: .4rem;
      letter-spacing: .06em;
      opacity: .78;
    }
    .hp-corner__value {
      font-size: .56rem;
      white-space: nowrap;
    }
    /* HP damage animation: scale up ~1.65×, swap to a red glowing palette,
       and tick the digits down in JS. Anchored to the top-right so growth
       expands toward the card body instead of off-screen. */
    .hp-corner.hp-corner--damage {
      transform: scale(1.65);
      background: linear-gradient(180deg, #fecaca, #b91c1c);
      color: #fff;
      border-color: #fee2e2;
      box-shadow:
        0 0 0 2px rgba(239, 68, 68, .55),
        0 0 18px 6px rgba(239, 68, 68, .7),
        0 4px 10px rgba(0, 0, 0, .5);
      animation: hp-corner-shake .35s ease-out;
      z-index: 6;
    }
    .hp-corner.hp-corner--damage .hp-corner__label { opacity: 1; }
    @keyframes hp-corner-shake {
      0%   { transform: scale(1.65) translateX(0); }
      25%  { transform: scale(1.7)  translateX(-2px); }
      55%  { transform: scale(1.6)  translateX(2px); }
      80%  { transform: scale(1.68) translateX(-1px); }
      100% { transform: scale(1.65) translateX(0); }
    }

    /* ── Damage counter (right side) ────────────────────────────────── */
    .damage-badge {
      position: absolute; right: 6px; top: 50%; transform: translateY(-50%);
      display: flex; flex-direction: column; align-items: center; gap: 0;
      background: rgba(0, 0, 0, .75);
      border: 1.5px solid #f87171;
      border-radius: 8px;
      padding: 4px 5px;
      z-index: 3;
    }
    .damage-badge__arrow { color: #f87171; font-size: .7rem; line-height: 1; }
    .damage-badge__val { color: #fff; font-size: .8rem; font-weight: 600; line-height: 1.1; }

    /* ── Energies (bottom-left) ─────────────────────────────────────── */
    .energies {
      position: absolute; bottom: 6px; left: 6px;
      display: flex; flex-wrap: wrap; gap: 3px;
      z-index: 3;
    }
    .energy-pip {
      width: 24px; height: 24px;
      background: rgba(17, 24, 39, .85);
      border: 1px solid rgba(255,255,255,.25);
      border-radius: 50%;
      display: grid; place-items: center;
      font-size: .94rem;
      line-height: 1;
      animation: energy-pip-pop .55s cubic-bezier(.2,.78,.22,1) both;
    }
    .energy-pip__icon {
      width: 100%; height: 100%;
      display: block;
      border-radius: 50%;
      pointer-events: none;
    }
    @keyframes energy-pip-pop {
      0%   { transform: scale(.3) rotate(0deg); opacity: 0; }
      45%  { transform: scale(2.1) rotate(180deg); opacity: 1; filter: brightness(1.7); }
      70%  { transform: scale(.85) rotate(290deg); filter: brightness(1); }
      88%  { transform: scale(1.08) rotate(345deg); }
      100% { transform: scale(1) rotate(360deg); }
    }

    /* ── Status chips (bottom-right) ────────────────────────────────── */
    .statuses {
      position: absolute; bottom: 6px; right: 6px;
      display: flex; flex-wrap: wrap; gap: 2px; justify-content: flex-end;
      z-index: 3;
    }
    .status-chip {
      font-size: .55rem; font-weight: 600;
      padding: 1px 4px; border-radius: 3px;
      color: #fff;
    }

    /* ── Misc badges ─────────────────────────────────────────────────── */
    .badge {
      position: absolute; top: 34px; right: 8px;
      font-size: .6rem; font-weight: 600;
      padding: 1px 5px; border-radius: 3px;
      z-index: 3;
    }
    .badge--ex   { background: #f59e0b; color: #000; }
    .badge--mega { background: #8b5cf6; color: #fff; }
    .badge--tool {
      top: -25px; right: 50%; max-width: 150px;
      transform: translateX(50%);
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      background: rgba(5,10,20,.9); border: 1px solid rgba(250,204,21,.65);
      color: #fde68a; font-size: .56rem; box-shadow: 0 3px 10px rgba(0,0,0,.45);
      z-index: 12;
    }

    /* ── Inline attack tray on the active card ─────────────────────── */
    .attack-tray {
      position: absolute;
      left: 7px;
      right: 7px;
      bottom: 9px;
      z-index: 9;
      display: flex;
      flex-direction: column;
      gap: 5px;
      pointer-events: auto;
    }
    .attack-chip {
      width: 100%;
      min-height: 34px;
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: center;
      gap: 7px;
      padding: 6px 7px;
      border: 1px solid rgba(248, 250, 252, .72);
      border-radius: 7px;
      background: linear-gradient(180deg, rgba(255, 248, 220, .96), rgba(210, 176, 91, .94));
      color: #17120b;
      box-shadow:
        0 6px 14px rgba(0, 0, 0, .42),
        inset 0 1px 0 rgba(255, 255, 255, .58);
      font: inherit;
      cursor: pointer;
      text-align: left;
      transition: transform .12s ease, filter .12s ease, box-shadow .12s ease;
    }
    .attack-chip:hover:not(:disabled),
    .attack-chip:focus-visible:not(:disabled) {
      transform: translateY(-1px);
      filter: brightness(1.07);
      box-shadow:
        0 9px 18px rgba(0, 0, 0, .48),
        0 0 0 2px rgba(251, 191, 36, .55),
        inset 0 1px 0 rgba(255, 255, 255, .66);
      outline: none;
    }
    .attack-chip:active:not(:disabled) {
      transform: translateY(0) scale(.99);
    }
    .attack-chip:disabled {
      opacity: .62;
      cursor: not-allowed;
      filter: grayscale(.35);
    }
    .attack-chip__main {
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .attack-chip__name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: .72rem;
      font-weight: 700;
      line-height: 1.05;
    }
    .attack-chip__cost {
      display: flex;
      gap: 2px;
      min-height: 12px;
    }
    .attack-chip__energy {
      width: 13px;
      height: 13px;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: rgba(15, 23, 42, .82);
      color: #f8fafc;
      font-size: .48rem;
      line-height: 1;
      box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .22);
    }
    .attack-chip__damage {
      min-width: 28px;
      padding: 3px 5px;
      border-radius: 6px;
      background: rgba(15, 23, 42, .9);
      color: #fef3c7;
      font-size: .78rem;
      font-weight: 700;
      line-height: 1;
      text-align: center;
      box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .18);
    }

    /* ── Empty slot ─────────────────────────────────────────────────── */
    .active-empty {
      width: 100%;
      aspect-ratio: 2.5 / 3.5;
      border-radius: 10px;
      border: 2px dashed;
      display: flex; align-items: center; justify-content: center;
      transition: opacity .2s;
    }
    .active-empty.side-opponent { border-color: rgba(74, 222, 128, 0.5); }
    .active-empty.side-player   { border-color: rgba(248, 113, 113, 0.5); }
    .active-empty__label { font-size: .65rem; color: #6b7280; }

    @media (max-width: 640px) {
      .active-card-stack {
        padding: 10px;
        margin: -10px;
      }

      .active-card::before,
      .active-card-stack--hovered .active-card::before,
      .active-card-stack:focus-visible .active-card::before {
        display: none;
      }

      .hp-corner {
        top: 5px;
        right: 5px;
        padding: 2px 5px;
      }

      .hp-corner__label {
        font-size: .34rem;
      }

      .hp-corner__value {
        font-size: .48rem;
      }

      .damage-badge {
        right: 4px;
        padding: 3px 4px;
      }

      .damage-badge__val {
        font-size: .66rem;
      }

      .energies {
        left: 4px;
        bottom: 4px;
        gap: 2px;
      }

      .energy-pip {
        width: 18px;
        height: 18px;
      }

      .statuses {
        right: 4px;
        bottom: 4px;
      }

      .status-chip {
        font-size: .46rem;
        padding-inline: 3px;
      }

      .badge {
        top: 25px;
        right: 5px;
        font-size: .48rem;
      }

      .attack-tray {
        position: fixed;
        left: .65rem;
        right: .65rem;
        bottom: calc(var(--hand-zone-h, 112px) + 8.9rem + max(.45rem, env(safe-area-inset-bottom)));
        z-index: 10002;
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(8.5rem, 1fr));
        gap: .45rem;
        padding: .4rem;
        border: 1px solid rgba(255, 255, 255, .12);
        border-radius: 12px;
        background: rgba(4, 8, 18, .9);
        box-shadow: 0 12px 30px rgba(0, 0, 0, .5);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
      }

      .attack-chip {
        min-height: 44px;
        border-radius: 10px;
        padding: .5rem .62rem;
      }

      .attack-chip:hover:not(:disabled),
      .attack-chip:focus-visible:not(:disabled) {
        transform: none;
      }

      .attack-chip__name {
        font-size: .68rem;
      }

      .attack-chip__damage {
        min-width: 2rem;
        font-size: .72rem;
      }
    }

    /* ── Landing-flight suppression ─────────────────────────────────── */
    .active-card--landing {
      opacity: 0 !important;
      animation: none !important;
      pointer-events: none !important;
    }
    .active-empty--landing { opacity: 0 !important; }

    /* ── Evolution Glow (CSS Animation adapter) ───────────────────────── */
    :host(.evolution-glow-fx) .active-card::after {
      content: '';
      position: absolute;
      inset: -14px;
      border-radius: 16px;
      pointer-events: none;
      z-index: -1;
      border: 1px solid rgba(192, 132, 252, 0);
      box-shadow: 
        0 0 18px 8px rgba(168, 85, 247, 0),
        0 0 42px 18px rgba(126, 34, 206, 0),
        0 0 80px 30px rgba(109, 40, 217, 0),
        inset 0 0 16px 4px rgba(216, 180, 254, 0);
      animation: evolution-glow-pulse 2.4s ease-out both;
    }

    @keyframes evolution-glow-pulse {
      0% {
        opacity: 0;
        box-shadow: 
          0 0 18px 8px rgba(168, 85, 247, 0),
          0 0 42px 18px rgba(126, 34, 206, 0),
          0 0 80px 30px rgba(109, 40, 217, 0),
          inset 0 0 16px 4px rgba(216, 180, 254, 0);
        border-color: rgba(192, 132, 252, 0);
      }
      3% {
        opacity: 1;
        box-shadow: 
          0 0 18px 8px rgba(168, 85, 247, 0.95),
          0 0 42px 18px rgba(126, 34, 206, 0.80),
          0 0 80px 30px rgba(109, 40, 217, 0.55),
          inset 0 0 16px 4px rgba(216, 180, 254, 0.35);
        border-color: rgba(192, 132, 252, 0.8);
      }
      7% { opacity: 0.6; }
      11% { opacity: 1; }
      16% { opacity: 0.7; }
      20% { opacity: 1; }
      100% {
        opacity: 0;
        box-shadow: 
          0 0 18px 8px rgba(168, 85, 247, 0.95),
          0 0 42px 18px rgba(126, 34, 206, 0.80),
          0 0 80px 30px rgba(109, 40, 217, 0.55),
          inset 0 0 16px 4px rgba(216, 180, 254, 0.35);
        border-color: rgba(192, 132, 252, 0.55);
      }
    }

    /* ── Hit animation: shake + red flash overlay (Fase 7b) ────────── */
    .active-card.is-hit::after {
      content: '';
      position: absolute; inset: 0;
      background: radial-gradient(ellipse at center, rgba(239,68,68,.55) 0%, rgba(239,68,68,0) 70%);
      animation: hit-flash .55s ease-out both;
      pointer-events: none;
      z-index: 4;
    }
    @keyframes hit-shake {
      0%   { transform: translate(0,0) rotate(0); }
      10%  { transform: translate(-6px,2px) rotate(-2deg); }
      25%  { transform: translate(6px,-2px) rotate(2deg); }
      40%  { transform: translate(-4px,1px) rotate(-1deg); }
      55%  { transform: translate(4px,-1px) rotate(1deg); }
      75%  { transform: translate(-2px,0) rotate(0); }
      100% { transform: translate(0,0) rotate(0); }
    }
    @keyframes hit-flash {
      0%   { opacity: 0; }
      20%  { opacity: 1; }
      100% { opacity: 0; }
    }

    /* ── Damage floater ──────────────────────────────────────────────
       --df-rgb drives the glow color; variants only swap the rgb triple
       and the body color, keeping a single text-shadow declaration. */
    .damage-floater {
      --df-rgb: 239,68,68;
      position: absolute;
      top: 38%; left: 50%;
      transform: translate(-50%, -50%);
      font-size: 2.2rem; font-weight: 700;
      color: #fff;
      text-shadow:
        0 0 10px rgba(var(--df-rgb),.95),
        0 0 24px rgba(var(--df-rgb),.7),
        0 3px 0 rgba(0,0,0,.7);
      animation: dmg-float .9s ease-out both;
      pointer-events: none;
      z-index: 5;
      white-space: nowrap;
      display: flex; align-items: baseline; gap: .35rem;
    }
    .damage-floater--weak  { color: #fde68a; }
    .damage-floater--resist { color: #bfdbfe; }
    .damage-floater--self { --df-rgb: 236,72,153; color: #fbcfe8; }
    .damage-floater--self[data-cause="RECOIL"],
    .damage-floater--self[data-cause="FLIP_TAILS_SELF_DAMAGE"] {
      --df-rgb: 251,146,60;
      color: #fed7aa;
    }
    .damage-floater .dmg-tag {
      font-size: .85rem; font-weight: 600;
      padding: 2px 5px; border-radius: 4px;
      background: rgba(0,0,0,.55);
    }
    .damage-floater .dmg-tag--self { background: rgba(236,72,153,.85); color: #fff; }
    .damage-floater--self[data-cause="RECOIL"] .dmg-tag--self,
    .damage-floater--self[data-cause="FLIP_TAILS_SELF_DAMAGE"] .dmg-tag--self {
      background: rgba(251,146,60,.9);
    }
    /* Card-wide tint pulse for self-damage — mirrors status-tick-tint shape. */
    .self-hit-tint {
      position: absolute; inset: 0;
      border-radius: inherit;
      pointer-events: none;
      z-index: 4;
      opacity: 0;
      mix-blend-mode: screen;
      background: #ec4899;
      animation: self-hit-tint-anim .9s ease-out both;
    }
    .self-hit-tint[data-cause="RECOIL"],
    .self-hit-tint[data-cause="FLIP_TAILS_SELF_DAMAGE"] { background: #fb923c; }
    @keyframes self-hit-tint-anim {
      0%   { opacity: 0; }
      25%  { opacity: .55; }
      100% { opacity: 0; }
    }
    @keyframes dmg-float {
      0%   { opacity: 0; transform: translate(-50%, -10%) scale(.6); }
      20%  { opacity: 1; transform: translate(-50%, -50%) scale(1.1); }
      60%  { opacity: 1; transform: translate(-50%, -65%) scale(1); }
      100% { opacity: 0; transform: translate(-50%, -110%) scale(.95); }
    }

    /* ── KO fainting effect ────────────────────────────────────────────
       Big shake → white flash + KO! text → tilt/grayscale/fade. The BE
       removes the pokemon from state right after, so the card unmounts
       once the effect concludes. */
    .active-card.is-koing {
      animation: ko-faint 1.1s ease-in forwards;
      pointer-events: none;
    }
    @keyframes ko-faint {
      0%   { transform: translate(0,0) rotate(0); filter: none; }
      6%   { transform: translate(-7px,2px) rotate(-3deg); filter: brightness(1.4); }
      14%  { transform: translate(7px,-2px) rotate(3deg); filter: brightness(1.4); }
      22%  { transform: translate(-6px,1px) rotate(-2deg); filter: brightness(1.2); }
      30%  { transform: translate(5px,-1px) rotate(2deg); filter: brightness(1.1); }
      40%  { transform: translate(0,0) rotate(0); filter: none; }
      55%  { transform: translate(0,4px) rotate(-2deg) scale(.98); filter: grayscale(.3) brightness(.9); }
      80%  { transform: translate(0,18px) rotate(-8deg) scale(.9); filter: grayscale(.7) brightness(.6); opacity: .6; }
      100% { transform: translate(0,28px) rotate(-12deg) scale(.85); filter: grayscale(1) brightness(.4); opacity: 0; }
    }
    .ko-flash {
      position: absolute;
      inset: 0;
      background: white;
      border-radius: inherit;
      opacity: 0;
      pointer-events: none;
      z-index: 6;
      animation: ko-flash-anim .55s ease-out forwards;
      mix-blend-mode: screen;
    }
    @keyframes ko-flash-anim {
      0%   { opacity: 0; }
      30%  { opacity: .95; }
      100% { opacity: 0; }
    }
    .ko-text {
      position: absolute;
      top: 32%; left: 50%;
      transform: translate(-50%, -50%) scale(.5);
      font-family: var(--font-family-base);
      font-weight: 700;
      font-size: 2.8rem;
      color: #fff;
      letter-spacing: 3px;
      text-shadow:
        0 0 14px rgba(239, 68, 68, .95),
        0 0 32px rgba(239, 68, 68, .7),
        0 3px 0 rgba(0, 0, 0, .8);
      pointer-events: none;
      z-index: 7;
      opacity: 0;
      animation: ko-text-anim 1.1s ease-out forwards;
    }
    @keyframes ko-text-anim {
      0%   { opacity: 0; transform: translate(-50%, -50%) scale(.5); }
      20%  { opacity: 1; transform: translate(-50%, -50%) scale(1.25); }
      45%  { opacity: 1; transform: translate(-50%, -50%) scale(1); }
      100% { opacity: 0; transform: translate(-50%, -90%) scale(.9); }
    }

    /* ── Status tick (POISONED / BURNED) ──────────────────────────────
       Tint overlay washes the card in source color for ~1s; floater shows
       PSN/BRN tag + the damage amount. Floater path mirrors dmg-float but
       starts lower and arcs higher to keep it distinct visually. */
    .status-tick-tint {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      pointer-events: none;
      z-index: 4;
      mix-blend-mode: multiply;
      opacity: 0;
      animation: status-tint-anim 1s ease-out forwards;
    }
    .status-tick-tint[data-source="POISONED"] { background: #a855f7; }
    .status-tick-tint[data-source="BURNED"]   { background: #f97316; }
    @keyframes status-tint-anim {
      0%   { opacity: 0; }
      18%  { opacity: .55; }
      55%  { opacity: .35; }
      100% { opacity: 0; }
    }

    .status-floater {
      --sf-rgb: 168,85,247;
      position: absolute;
      top: 46%; left: 50%;
      transform: translate(-50%, -50%);
      font-size: 1.55rem; font-weight: 700;
      color: #fff;
      pointer-events: none;
      z-index: 5;
      white-space: nowrap;
      display: flex; align-items: baseline; gap: .35rem;
      animation: status-float 1s ease-out both;
      text-shadow:
        0 0 10px rgba(var(--sf-rgb),.95),
        0 0 22px rgba(var(--sf-rgb),.65),
        0 2px 0 rgba(0,0,0,.7);
    }
    .status-floater[data-source="BURNED"] { --sf-rgb: 249,115,22; }
    .status-floater__src {
      font-size: .68rem; font-weight: 600;
      padding: 2px 5px; border-radius: 4px;
      background: rgba(0, 0, 0, .58);
      letter-spacing: .04em;
    }
    @keyframes status-float {
      0%   { opacity: 0; transform: translate(-50%, -20%) scale(.65); }
      22%  { opacity: 1; transform: translate(-50%, -50%) scale(1.08); }
      65%  { opacity: 1; transform: translate(-50%, -75%) scale(1); }
      100% { opacity: 0; transform: translate(-50%, -125%) scale(.92); }
    }

    /* ── Attacker lunge ─────────────────────────────────────────────────
       The lunge takes the card forward (toward the opponent side of the
       board), brightens it, then snaps back. Side-specific keyframes so
       the player's pokemon lunges UP and the opponent's lunges DOWN.
       Overrides the base side-* transform via specificity. */
    /* Shared keyframe; --lunge-dir flips rotateX/translateY for opponent side. */
    .active-card.is-attacking {
      z-index: 10;
    }
    .active-card.side-player.is-attacking,
    .active-card.side-opponent.is-attacking {
      animation: attack-lunge .7s cubic-bezier(.4,0,.25,1.45) both !important;
    }
    .active-card.side-player.is-attacking   { --lunge-dir: 1; }
    .active-card.side-opponent.is-attacking { --lunge-dir: -1; }
    @keyframes attack-lunge {
      0%   { transform: perspective(900px) rotateX(calc(-7deg * var(--lunge-dir))) translateZ(12px) translateY(0) scale(1); filter: brightness(1); }
      35%  { transform: perspective(900px) rotateX(calc(-7deg * var(--lunge-dir))) translateZ(22px) translateY(calc(-22px * var(--lunge-dir))) scale(1.05); filter: brightness(1.25); }
      55%  { transform: perspective(900px) rotateX(calc(-7deg * var(--lunge-dir))) translateZ(24px) translateY(calc(-26px * var(--lunge-dir))) scale(1.06); filter: brightness(1.35); }
      100% { transform: perspective(900px) rotateX(calc(-7deg * var(--lunge-dir))) translateZ(12px) translateY(0) scale(1); filter: brightness(1); }
    }

    /* ── Status APPLIED (POISONED!/BURNED!/etc.) ──────────────────────
       Brief colored flash + horizontal banner that the player can read on the
       hit. Color map matches the existing status pip palette. */
    .status-applied-tint {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      pointer-events: none;
      z-index: 4;
      mix-blend-mode: screen;
      opacity: 0;
      animation: status-applied-tint-anim 1.1s ease-out forwards;
    }
    .status-applied-tint[data-cond="POISONED"]  { background: #a855f7; }
    .status-applied-tint[data-cond="BURNED"]    { background: #f97316; }
    .status-applied-tint[data-cond="PARALYZED"] { background: #eab308; }
    .status-applied-tint[data-cond="ASLEEP"]    { background: #6366f1; }
    .status-applied-tint[data-cond="CONFUSED"]  { background: #ec4899; }
    @keyframes status-applied-tint-anim {
      0%   { opacity: 0; }
      18%  { opacity: .65; }
      55%  { opacity: .35; }
      100% { opacity: 0; }
    }

    .status-applied-banner {
      --status-accent: var(--gold, #c9a227);
      position: absolute;
      top: 50%; left: 50%;
      transform: translate(-50%, -50%);
      display: flex;
      align-items: center;
      gap: .4rem;
      padding: .32rem .8rem;
      border-radius: 8px;
      background: color-mix(in srgb, var(--status-accent) 8%, rgba(15,15,26,.96));
      border: 1px solid color-mix(in srgb, var(--status-accent) 28%, transparent);
      pointer-events: none;
      z-index: 6;
      animation: status-applied-banner-anim 1.1s ease-out both;
      white-space: nowrap;
    }
    .status-applied-banner[data-cond="POISONED"]  { --status-accent: #a855f7; color: #d8b4fe; }
    .status-applied-banner[data-cond="BURNED"]    { --status-accent: #f97316; color: #fed7aa; }
    .status-applied-banner[data-cond="PARALYZED"] { --status-accent: #eab308; color: #fef3c7; }
    .status-applied-banner[data-cond="ASLEEP"]    { --status-accent: #6366f1; color: #c7d2fe; }
    .status-applied-banner[data-cond="CONFUSED"]  { --status-accent: #ec4899; color: #fbcfe8; }

    .status-applied-banner__tag {
      font-family: var(--font-family-base);
      font-weight: 700;
      font-size: .7rem;
      letter-spacing: 1.5px;
      padding: 2px 5px;
      border-radius: 4px;
      background: transparent;
    }
    .status-applied-banner__txt {
      font-family: var(--font-family-base);
      font-weight: 700;
      font-size: .88rem;
      letter-spacing: 1.5px;
      color: #fff;
      text-shadow: none;
    }
    @keyframes status-applied-banner-anim {
      0%   { opacity: 0; transform: translate(-50%, -50%) scale(.5); }
      18%  { opacity: 1; transform: translate(-50%, -50%) scale(1.18); }
      35%  { opacity: 1; transform: translate(-50%, -50%) scale(1); }
      80%  { opacity: 1; transform: translate(-50%, -50%) scale(1); }
      100% { opacity: 0; transform: translate(-50%, -90%) scale(.95); }
    }

    /* ── Heal aura (POKEMON_HEALED — Refresh, Recover, etc.) ─────── */
    .heal-aura {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      pointer-events: none;
      z-index: 5;
      background: radial-gradient(circle at 50% 55%,
        rgba(74, 222, 128, .55) 0%,
        rgba(34, 197, 94, .35) 35%,
        rgba(16, 185, 129, 0) 70%);
      box-shadow:
        0 0 18px 4px rgba(74, 222, 128, .55),
        inset 0 0 22px rgba(187, 247, 208, .65);
      mix-blend-mode: screen;
      animation: heal-aura-anim 1.2s ease-out both;
    }
    @keyframes heal-aura-anim {
      0%   { opacity: 0; transform: scale(.92); }
      20%  { opacity: 1; transform: scale(1.04); }
      55%  { opacity: 1; transform: scale(1.02); }
      100% { opacity: 0; transform: scale(1.08); }
    }
    .heal-floater {
      position: absolute;
      left: 50%;
      top: 38%;
      transform: translate(-50%, -50%);
      pointer-events: none;
      z-index: 7;
      font-family: var(--font-family-base);
      font-weight: 800;
      font-size: 1.5rem;
      color: #bbf7d0;
      text-shadow:
        0 0 8px rgba(74, 222, 128, .9),
        0 2px 4px rgba(0, 0, 0, .55);
      animation: heal-float .95s ease-out both;
    }
    @keyframes heal-float {
      0%   { opacity: 0; transform: translate(-50%, -20%) scale(.6); }
      18%  { opacity: 1; transform: translate(-50%, -45%) scale(1.15); }
      35%  { opacity: 1; transform: translate(-50%, -55%) scale(1); }
      100% { opacity: 0; transform: translate(-50%, -110%) scale(.95); }
    }
    .heal-sparkle {
      position: absolute;
      pointer-events: none;
      z-index: 6;
      font-size: 1.05rem;
      color: #d1fae5;
      text-shadow: 0 0 6px rgba(74, 222, 128, .9);
      opacity: 0;
      animation: heal-sparkle-anim 1.1s ease-out both;
    }
    .heal-sparkle--a { left: 18%; top: 22%; animation-delay: 0s; }
    .heal-sparkle--b { right: 16%; top: 30%; animation-delay: .15s; }
    .heal-sparkle--c { left: 32%; bottom: 18%; animation-delay: .3s; }
    @keyframes heal-sparkle-anim {
      0%   { opacity: 0; transform: scale(.5) rotate(0deg); }
      30%  { opacity: 1; transform: scale(1.2) rotate(40deg); }
      70%  { opacity: .9; transform: scale(1) rotate(70deg); }
      100% { opacity: 0; transform: scale(.7) translateY(-12px) rotate(100deg); }
    }
  `],
  host: { class: 'block' },
})
export class ActivePokemonComponent implements OnDestroy {
  readonly energyIconUrl = energyIconUrl;

  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly translate = inject(TranslateService);

  readonly pokemon         = input<InPlayPokemonDTO | null>(null);
  readonly faceDown        = input<boolean>(false);
  readonly side            = input<'player' | 'opponent'>('player');
  readonly selected        = input<boolean>(false);
  /** Hides the slot (opacity 0, no animations) while a landing flight clone is in progress. */
  readonly landing         = input<boolean>(false);
  readonly energySummaries = input<AttachedEnergySummary[]>([]);
  readonly dropListId      = input<string>('active-drop');
  readonly connectedLists  = input<string[]>([]);
  readonly dropEnabled     = input<boolean>(false);
  readonly dropAllowed     = input<(card: Card, target: InPlayPokemonDTO | null) => boolean>(() => false);
  readonly suppressHoverLift = input<boolean>(false);
  readonly attacksEnabled  = input<boolean>(false);
  readonly firstTurnAttackBlocked = input<boolean>(false);
  readonly actionLocked    = input<boolean>(false);
  /** Last damage event from WebSocketService. Component triggers a hit animation
   *  when tick changes AND defenderId === this pokemon's instanceId. */
  readonly incomingHit     = input<DamageEventVM | null>(null);
  /** Last KO event. Plays a fainting effect (intense shake + white flash +
   *  scale-down/desaturate) when targetInstanceId matches this pokemon. */
  readonly incomingKO      = input<KoEventVM | null>(null);
  /** Last between-turns status tick (POISONED/BURNED). Plays a tinted floater
   *  + brief color flash on the matching active pokemon. */
  readonly incomingStatusTick = input<StatusTickVM | null>(null);
  /** Last ATTACK_DECLARED event. Plays a forward-lunge animation when
   *  attackerId === this pokemon's instanceId (give the attacker visible
   *  presence — previously only the defender reacted via the damage floater). */
  readonly incomingAttack  = input<AttackDeclaredVM | null>(null);
  /** Last STATUS_APPLIED event. Plays a colored flash + floater ("BURNED!",
   *  "POISONED!" etc.) on the matching pokemon. */
  readonly incomingStatusApplied = input<StatusAppliedVM | null>(null);
  /** Last POKEMON_HEALED event. Plays a green heal aura + "+N" floater when
   *  pokemonInstanceId matches this pokemon (e.g. Corsola's Refresh). */
  readonly incomingHeal    = input<HealEventVM | null>(null);

  readonly select         = output<InPlayPokemonDTO>();
  readonly attackDeclared = output<string>();
  readonly zoomRequested  = output<{ cardId: string; pokemon: InPlayPokemonDTO }>();
  readonly cardDropped    = output<CdkDragDrop<unknown>>();

  readonly imageError = signal(false);
  readonly hovered = signal(false);
  readonly revealing = signal(false);
  private _wasFaceDown = false;
  private _revealTimer: ReturnType<typeof setTimeout> | null = null;

  onSelect(pokemon: InPlayPokemonDTO): void {
    if (!this.faceDown()) this.select.emit(pokemon);
  }

  onCardContextMenu(event: MouseEvent, pokemon: InPlayPokemonDTO): void {
    if (this.faceDown()) {
      event.preventDefault();
      return;
    }
    this.onContextMenu(event, pokemon);
  }

  readonly dropEnterPredicate = (drag: CdkDrag<unknown>): boolean => {
    const card = drag.data as Card | undefined;
    return this.dropEnabled() && !!card?.id && this.dropAllowed()(card, this.pokemon());
  };

  // Currently-displayed hit (cleared after the animation window).
  private readonly _activeHit = signal<DamageEventVM | null>(null);
  readonly hitVisible = this._activeHit.asReadonly();
  private _lastAppliedTick = -1;
  private _hitTimer: ReturnType<typeof setTimeout> | null = null;

  // KO animation state (cleared after the fainting animation window).
  private readonly _koing = signal(false);
  readonly koing = this._koing.asReadonly();
  private _lastAppliedKoTick = -1;
  private _koTimer: ReturnType<typeof setTimeout> | null = null;

  /** Snapshot of the last non-null pokemon. While `pokemon()` is null but a
   *  KO animation is pending or playing, the template falls back to this
   *  snapshot so the fainting sprite isn't yanked out by an early STATE_SYNC.
   *  Clearing is deferred (`_clearHoldTimer`) so an incoming POKEMON_KO event
   *  — which the sequencer dispatches *after* the state already removed the
   *  pokemon — still has a target to animate against. */
  private readonly _heldPokemon = signal<InPlayPokemonDTO | null>(null);
  readonly displayPokemon = this._heldPokemon.asReadonly();
  private _clearHoldTimer: ReturnType<typeof setTimeout> | null = null;
  /** Grace window from "live pokemon went null" to "snapshot is cleared".
   *  Must exceed the sequencer's worst-case lag before a POKEMON_KO arrives
   *  (ATTACK_ANIM ≈ 800ms + DAMAGE_ANIM ≈ 1200ms = 2s) plus the KO animation
   *  itself (~1100ms). 3500ms gives margin against jittery batches. */
  private static readonly HOLD_GRACE_MS = 3500;

  // Status tick animation state.
  private readonly _statusTick = signal<StatusTickVM | null>(null);
  readonly statusTickVisible = this._statusTick.asReadonly();
  private _lastAppliedStatusTickN = -1;
  private _statusTickTimer: ReturnType<typeof setTimeout> | null = null;

  // Attacker lunge animation state.
  private readonly _attacking = signal(false);
  readonly attacking = this._attacking.asReadonly();
  private _lastAppliedAttackTick = -1;
  private _attackTimer: ReturnType<typeof setTimeout> | null = null;

  // Status-applied animation state.
  private readonly _statusApplied = signal<StatusAppliedVM | null>(null);
  readonly statusAppliedVisible = this._statusApplied.asReadonly();
  private _lastAppliedStatusAppliedTick = -1;
  private _statusAppliedTimer: ReturnType<typeof setTimeout> | null = null;

  // Heal animation state (POKEMON_HEALED — Refresh, Recover, etc.).
  private readonly _healing = signal<HealEventVM | null>(null);
  readonly healVisible = this._healing.asReadonly();
  private _lastAppliedHealTick = -1;
  private _healTimer: ReturnType<typeof setTimeout> | null = null;

  // HP-corner damage animation. When `pokemon.currentHp` drops we scale the
  // corner badge up, tint it red, and tick the number down from the previous
  // value to the new value so the player can see HP being subtracted in real
  // time. While the countdown is in flight we render `displayedHp()` instead
  // of `p.currentHp` so the visible digits trail the underlying state.
  private readonly _hpAnimating = signal(false);
  readonly hpAnimating = this._hpAnimating.asReadonly();
  private readonly _displayedHp = signal<number | null>(null);
  readonly displayedHp = this._displayedHp.asReadonly();
  private _lastHpInstanceId: string | null = null;
  private _lastHpValue: number | null = null;
  private _hpTickFrame: ReturnType<typeof requestAnimationFrame> | null = null;
  private _hpAnimTimer: ReturnType<typeof setTimeout> | null = null;
  /** Total duration of the HP tick + scale-up window. */
  private static readonly HP_ANIM_MS = 1100;

  constructor() {
    effect(() => {
      const concealed = this.faceDown();
      if (this._wasFaceDown && !concealed) {
        this.revealing.set(true);
        if (this._revealTimer) clearTimeout(this._revealTimer);
        this._revealTimer = setTimeout(() => {
          this.revealing.set(false);
          this._revealTimer = null;
        }, 700);
      }
      this._wasFaceDown = concealed;
    });

    effect(() => {
      this.pokemon();
      this.imageError.set(false);
    });

    effect(() => {
      // When drag starts, suppressHoverLift flips to true. If the card was already
      // hovered (pointer was over it before the drag began), CDK pointer-capture
      // prevents pointerleave from firing, so the hover lift stays visible during
      // the entire drag. Force-resetting here guarantees the card snaps back as
      // soon as the drag is detected, regardless of pointer-capture state.
      if (this.suppressHoverLift() || this.landing() || this.hitVisible() || this.koing() || this.attacking()) {
        this.resetHoverLift();
      }
    });

    // Sync display snapshot: track live pokemon. When the live slot goes
    // null, schedule a deferred clear so a pending KO event still has a
    // sprite to animate. Any new live pokemon (replacement / evolution)
    // cancels the deferred clear and refreshes the snapshot.
    effect(() => {
      const live = this.pokemon();
      if (live) {
        this._heldPokemon.set(live);
        if (this._clearHoldTimer) {
          clearTimeout(this._clearHoldTimer);
          this._clearHoldTimer = null;
        }
        return;
      }
      if (this._koing() || this._clearHoldTimer) return;
      this._clearHoldTimer = setTimeout(() => {
        this._clearHoldTimer = null;
        if (!this._koing() && !this.pokemon()) {
          this._heldPokemon.set(null);
        }
      }, ActivePokemonComponent.HOLD_GRACE_MS);
    });

    // Damage trigger: when a new tick arrives addressed to this pokemon, fire the animation.
    effect(() => {
      const hit = this.incomingHit();
      const p = this.pokemon();
      if (!hit || !p) return;
      if (hit.tick === this._lastAppliedTick) return;
      if (hit.defenderId !== p.instanceId) return;
      this._lastAppliedTick = hit.tick;
      this._activeHit.set(hit);
      if (this._hitTimer) clearTimeout(this._hitTimer);
      this._hitTimer = setTimeout(() => this._activeHit.set(null), 1000);
    });

    // KO trigger: relies on the held snapshot, NOT the live pokemon — the
    // sequencer dispatches POKEMON_KO after STATE_SYNC has already removed
    // the pokemon from the slot, so `pokemon()` is usually null by then.
    effect(() => {
      const ko = this.incomingKO();
      const target = this._heldPokemon();
      if (!ko || !target) return;
      if (ko.tick === this._lastAppliedKoTick) return;
      if (ko.targetInstanceId !== target.instanceId) return;
      this._lastAppliedKoTick = ko.tick;
      const koedId = ko.targetInstanceId;
      this._koing.set(true);
      if (this._koTimer) clearTimeout(this._koTimer);
      if (this._clearHoldTimer) {
        clearTimeout(this._clearHoldTimer);
        this._clearHoldTimer = null;
      }
      this._koTimer = setTimeout(() => {
        this._koing.set(false);
        // After the fainting effect ends, empty the slot. If state-sync is
        // lagging and `pokemon()` still references the KO'd instance, force
        // null so the card doesn't snap back into view (opacity 0 → 100%)
        // while the bench-promotion prompt is up. A genuine replacement
        // (different instanceId) is honored.
        const live = this.pokemon();
        if (!live || live.instanceId === koedId) {
          this._heldPokemon.set(null);
        } else {
          this._heldPokemon.set(live);
        }
      }, 1100);
    });

    // Status tick: POISONED/BURNED damage between turns. Tinted floater +
    // colored flash. Skip amount=0 (BURNED heads — safe outcome).
    effect(() => {
      const tick = this.incomingStatusTick();
      const p = this.pokemon();
      if (!tick || !p) return;
      if (tick.tick === this._lastAppliedStatusTickN) return;
      if (tick.targetInstanceId !== p.instanceId) return;
      if (tick.amount <= 0) return;
      this._lastAppliedStatusTickN = tick.tick;
      this._statusTick.set(tick);
      if (this._statusTickTimer) clearTimeout(this._statusTickTimer);
      this._statusTickTimer = setTimeout(() => this._statusTick.set(null), 1100);
    });

    // Attacker lunge: when this pokemon is the attacker, animate a forward
    // lunge ("charges in then snaps back"). Player and opponent sides lunge
    // in opposite vertical directions thanks to the .side-* base transforms.
    effect(() => {
      const atk = this.incomingAttack();
      const p = this.pokemon();
      if (!atk || !p) return;
      if (atk.tick === this._lastAppliedAttackTick) return;
      if (atk.attackerId !== p.instanceId) return;
      this._lastAppliedAttackTick = atk.tick;
      // Skip the lunge for non-damaging attacks (status-only / effect-only):
      // they shouldn't visually look like a physical strike.
      const def = p.attacks.find(a => a.name === atk.attackName);
      if (def && (def.baseDamage ?? 0) <= 0) return;
      this._attacking.set(true);
      if (this._attackTimer) clearTimeout(this._attackTimer);
      this._attackTimer = setTimeout(() => this._attacking.set(false), 700);
    });

    // Heal trigger: when POKEMON_HEALED addressed to this pokemon arrives,
    // show a green aura + sparkles + "+N" floater. Used for self-heal attacks
    // (Refresh, Recover…) instead of the projectile/hit visuals.
    effect(() => {
      const heal = this.incomingHeal();
      const target = this._heldPokemon();
      if (!heal || !target) return;
      if (heal.tick === this._lastAppliedHealTick) return;
      if (heal.pokemonInstanceId !== target.instanceId) return;
      this._lastAppliedHealTick = heal.tick;
      this._healing.set(heal);
      if (this._healTimer) clearTimeout(this._healTimer);
      this._healTimer = setTimeout(() => this._healing.set(null), 1200);
    });

    // HP-corner damage animation: watch `pokemon.currentHp`. Any drop (attack
    // damage, self damage, status tick — all funnel through the same field)
    // triggers a scale-up + red tint and counts the displayed digits down
    // from the previous HP to the new HP over HP_ANIM_MS.
    effect(() => {
      const p = this.pokemon();
      if (!p) {
        this.cancelHpAnim();
        this._lastHpInstanceId = null;
        this._lastHpValue = null;
        this._displayedHp.set(null);
        return;
      }
      // Reset baseline on slot/pokemon change so the new pokemon's starting
      // HP doesn't read as a sudden loss.
      if (this._lastHpInstanceId !== p.instanceId) {
        this.cancelHpAnim();
        this._lastHpInstanceId = p.instanceId;
        this._lastHpValue = p.currentHp;
        this._displayedHp.set(null);
        return;
      }
      const prev = this._lastHpValue ?? p.currentHp;
      const next = p.currentHp;
      this._lastHpValue = next;
      if (next >= prev) {
        // Heal or no change — drop any in-flight animation, snap to live value.
        this.cancelHpAnim();
        this._displayedHp.set(null);
        return;
      }
      this.startHpDamageAnim(prev, next);
    });

    // Status applied: colored flash + floater showing the condition name.
    effect(() => {
      const ev = this.incomingStatusApplied();
      const p = this.pokemon();
      if (!ev || !p) return;
      if (ev.tick === this._lastAppliedStatusAppliedTick) return;
      if (ev.targetInstanceId !== p.instanceId) return;
      this._lastAppliedStatusAppliedTick = ev.tick;
      this._statusApplied.set(ev);
      if (this._statusAppliedTimer) clearTimeout(this._statusAppliedTimer);
      this._statusAppliedTimer = setTimeout(() => this._statusApplied.set(null), 1200);
    });
  }

  private cancelHpAnim(): void {
    if (this._hpTickFrame != null) {
      cancelAnimationFrame(this._hpTickFrame);
      this._hpTickFrame = null;
    }
    if (this._hpAnimTimer) {
      clearTimeout(this._hpAnimTimer);
      this._hpAnimTimer = null;
    }
    this._hpAnimating.set(false);
  }

  ngOnDestroy(): void {
    if (this._revealTimer) clearTimeout(this._revealTimer);
    // Hay hasta ~12 instancias por tablero. Sin esto, los timers/rAF de
    // animación pendientes siguen disparando (seteando signals) sobre un
    // componente ya destruido si se navega fuera de la partida a mitad de una
    // animación. Solo limpia recursos visuales; no toca estado de juego.
    [
      this._hitTimer,
      this._koTimer,
      this._clearHoldTimer,
      this._statusTickTimer,
      this._attackTimer,
      this._statusAppliedTimer,
      this._healTimer,
    ].forEach((t) => {
      if (t) clearTimeout(t);
    });
    this.cancelHpAnim(); // cancela _hpTickFrame (rAF) + _hpAnimTimer
    const card = this.activeCardElement();
    if (card) gsap.killTweensOf(card);
  }

  private startHpDamageAnim(from: number, to: number): void {
    this.cancelHpAnim();
    this._displayedHp.set(from);
    this._hpAnimating.set(true);
    const start = performance.now();
    const duration = ActivePokemonComponent.HP_ANIM_MS;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // ease-out cubic so the digits decelerate as they settle
      const eased = 1 - Math.pow(1 - t, 3);
      const current = Math.round(from + (to - from) * eased);
      this._displayedHp.set(current);
      if (t < 1) {
        this._hpTickFrame = requestAnimationFrame(tick);
      } else {
        this._hpTickFrame = null;
        this._displayedHp.set(null);
        this._hpAnimating.set(false);
      }
    };
    this._hpTickFrame = requestAnimationFrame(tick);
  }

  /** Short tag shown next to the self-damage floater. */
  selfDamageTag(cause: string): string {
    switch (cause) {
      case 'CONFUSION': return 'CNF';
      case 'RECOIL': return 'RECOIL';
      case 'FLIP_TAILS_SELF_DAMAGE': return 'RECOIL';
      default: return 'SELF';
    }
  }

  /** Short tag for a condition (matches the status pips already on the card). */
  statusTag(condition: string): string {
    switch (condition) {
      case 'POISONED': return 'PSN';
      case 'BURNED': return 'BRN';
      case 'PARALYZED': return 'PAR';
      case 'ASLEEP': return 'SLP';
      case 'CONFUSED': return 'CNF';
      default: return condition;
    }
  }

  readonly primaryType = computed(() => this.pokemon()?.types?.[0] ?? null);

  typeIcon(type: string): string {
    return TYPE_ICON[type] ?? '◎';
  }

  cardImageUrl(p: InPlayPokemonDTO): string {
    return `/api/cards/${p.cardId}/image/large`;
  }

  hpPercent(p: InPlayPokemonDTO): number {
    if (!p.maxHp) return 0;
    return Math.max(0, Math.min(100, (p.currentHp / p.maxHp) * 100));
  }

  hpColor(p: InPlayPokemonDTO): string {
    const pct = this.hpPercent(p);
    if (pct > 50) return '#22c55e';
    if (pct > 25) return '#f59e0b';
    return '#ef4444';
  }

  statusLabel(s: StatusCondition): string { return STATUS_LABEL[s] ?? s; }
  statusColor(s: StatusCondition): string { return STATUS_COLOR[s] ?? '#6b7280'; }

  activeTooltip(p: InPlayPokemonDTO): string {
    return this.translate.instant('GAME.BOARD.CARD_INTERACTION_TOOLTIP', { name: p.name });
  }

  onContextMenu(event: MouseEvent, pokemon: InPlayPokemonDTO): void {
    event.preventDefault();
    event.stopPropagation();
    this.zoomRequested.emit({ cardId: pokemon.cardId, pokemon });
  }

  onPointerEnter(event: PointerEvent): void {
    this.activateHover(event);
  }

  onPointerMove(event: PointerEvent): void {
    if (!this.hovered()) {
      this.activateHover(event);
    }
  }

  private activateHover(event: PointerEvent): void {
    if (event.pointerType !== 'mouse') return;
    if (this.suppressHoverLift() || this.landing() || this.hitVisible() || this.koing() || this.attacking()) return;
    // Belt-and-suspenders: also suppress if CDK currently has an item hovering
    // over this drop list (cdk-drop-list-receiving) or being dragged inside it.
    // This covers the window between cdkDragStarted and the suppressHoverLift
    // signal propagating, as well as any CDK-triggered pointer events during drag.
    const hostEl = this.host.nativeElement as HTMLElement;
    if (hostEl.classList.contains('cdk-drop-list-receiving') ||
        hostEl.classList.contains('cdk-drop-list-dragging')) return;

    const card = this.activeCardElement();
    if (!card) return;

    this.hovered.set(true);
    gsap.killTweensOf(card);
    gsap.to(card, {
      '--active-hover-y': '0px',
      '--active-hover-scale': 1,
      duration: 0.16,
      ease: 'power2.out',
      overwrite: true,
    });
  }

  onPointerLeave(): void {
    this.resetHoverLift();
  }

  onDrop(event: CdkDragDrop<unknown>): void {
    if (!this.dropEnabled()) return;
    this.cardDropped.emit(event);
  }

  onAttackClick(event: MouseEvent, attackName: string): void {
    event.preventDefault();
    event.stopPropagation();
    if (this.firstTurnAttackBlocked() || this.actionLocked()) return;
    this.attackDeclared.emit(attackName);
  }

  toolName(cardId: string): string {
    return cardId === 'xy1-121' ? 'Muscle Band (+20)' : cardId;
  }

  private activeCardElement(): HTMLElement | null {
    return (this.host.nativeElement as HTMLElement).querySelector('.active-card');
  }

  private resetHoverLift(): void {
    const card = this.activeCardElement();
    this.hovered.set(false);
    if (!card) return;

    gsap.killTweensOf(card);
    gsap.to(card, {
      '--active-hover-y': '0px',
      '--active-hover-scale': 1,
      duration: 0.14,
      ease: 'power2.out',
      overwrite: true,
      onComplete: () => {
        card.style.removeProperty('--active-hover-y');
        card.style.removeProperty('--active-hover-scale');
      },
    });
  }
}
