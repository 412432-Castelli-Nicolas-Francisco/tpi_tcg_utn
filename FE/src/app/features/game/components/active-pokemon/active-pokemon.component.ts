import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { CdkDrag, CdkDragDrop, CdkDropList } from '@angular/cdk/drag-drop';
import { AttachedEnergySummary, InPlayPokemonDTO, StatusCondition } from '../../game-board/game.models';
import { AttackDeclaredVM, DamageEventVM, KoEventVM, StatusTickVM } from '../../game-board/websocket.service';
import { Card } from '../../../../shared/models/card.models';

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
  imports: [CdkDropList],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (pokemon(); as p) {
      <div
        cdkDropList
        [id]="dropListId()"
        [cdkDropListDisabled]="!dropEnabled()"
        [cdkDropListConnectedTo]="dropEnabled() ? connectedLists() : []"
        [cdkDropListEnterPredicate]="dropEnterPredicate"
        (cdkDropListDropped)="onDrop($event)"
        class="active-card"
        [class.selected]="selected()"
        [class.is-koing]="koing()"
        [class.is-attacking]="attacking()"
        [class.side-player]="side() === 'player'"
        [class.side-opponent]="side() === 'opponent'"
        [class.drop-enabled]="dropEnabled()"
        [class.is-hit]="hitVisible()"
        [attr.data-tooltip]="activeTooltip(p)"
        (click)="select.emit(p)"
        (contextmenu)="onContextMenu($event, p.cardId)"
        [attr.aria-label]="p.name + ' ' + p.currentHp + '/' + p.maxHp + ' HP'"
        role="button"
        tabindex="0"
        (keydown.enter)="select.emit(p)"
        (keydown.space)="select.emit(p)"
      >
        <!-- HP badge (top-left) -->
        <div class="hp-badge" [class.hp-low]="hpPercent(p) <= 25" [class.hp-mid]="hpPercent(p) <= 50 && hpPercent(p) > 25">
          <span class="hp-badge__value">{{ p.currentHp }}</span>
          <span class="hp-badge__sep">/</span>
          <span class="hp-badge__max">{{ p.maxHp }}</span>
          @if (primaryType()) {
            <span class="hp-badge__type">{{ typeIcon(primaryType()!) }}</span>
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
              @for (s of energySummaries(); track s.cardId) {
                <span class="energy-pip" [title]="s.name + (s.providesAny ? ' (any type)' : '')">
                  {{ typeIcon(primaryProvidedType(s)) }}
                </span>
              }
            } @else {
              @for (e of p.attachedEnergies; track $index) {
                <span class="energy-pip" [title]="e">{{ typeIcon(e) }}</span>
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
        @if (p.attachedTool) { <span class="badge badge--tool" [title]="p.attachedTool">🔧</span> }

        <!-- KO white flash overlay -->
        @if (koing()) {
          <div class="ko-flash"></div>
          <div class="ko-text">KO!</div>
        }

        <!-- Damage floater (-XX) shown for ~900ms after a hit -->
        @if (hitVisible(); as h) {
          <div class="damage-floater"
               [class.damage-floater--weak]="h.weaknessApplied"
               [class.damage-floater--resist]="h.resistanceApplied">
            -{{ h.finalDamage }}
            @if (h.weaknessApplied) { <span class="dmg-tag">×2</span> }
            @if (h.resistanceApplied) { <span class="dmg-tag">−20</span> }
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
        aria-label="Empty active spot"
      >
        <span class="active-empty__label">Active</span>
      </div>
    }
  `,
  styles: [`
    :host { display: block; }

    /* ── Card shell ──────────────────────────────────────────────────── */
    .active-card {
      position: relative;
      width: 100%;
      aspect-ratio: 2.5 / 3.5;
      border-radius: 10px;
      overflow: visible;
      cursor: pointer;
      user-select: none;
      background: #111827;
      border: 0;
      transition: transform .18s ease, box-shadow .35s ease;
    }
    /* Force every descendant (img, badges, HP bar, energies, statuses) to
       inherit the card's pointer cursor — some browsers reset cursor on
       <img> and absolutely-positioned overlays. */
    .active-card * { cursor: inherit; }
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
      font-weight: 800;
      line-height: 1.25;
      text-align: center;
      box-shadow: 0 10px 24px rgba(0,0,0,.55), 0 0 12px rgba(251,191,36,.18);
      opacity: 0;
      pointer-events: none;
      transition: opacity .14s ease, transform .14s ease;
      white-space: normal;
      z-index: 30;
    }
    .active-card.side-opponent::before {
      top: calc(100% + 9px);
      bottom: auto;
      transform: translate(-50%, -8px);
    }
    .active-card:hover::before,
    .active-card:focus-visible::before {
      opacity: 1;
      transform: translate(-50%, 0);
    }

    /* Side-specific depth: 3D tilt + lift so the card pops off the table. The
       perspective() lives in the card's own transform so we don't depend on a
       preserve-3d chain through every wrapper. */
    .active-card.side-player {
      /* --evolve-lift-y is tweened by EvolutionOverlayService during evolutions. */
      transform: perspective(900px) rotateX(-7deg) translateZ(12px) translateY(var(--evolve-lift-y, 0px));
      box-shadow:
        0 4px 0 rgba(0,0,0,.66),
        0 12px 26px -2px rgba(0,0,0,.68),
        0 24px 44px -8px rgba(0,0,0,.45),
        0 36px 60px -14px rgba(0,0,0,.30);
      animation: active-breathe-player 2.8s ease-in-out infinite;
    }
    .active-card.side-opponent {
      transform: perspective(900px) rotateX(7deg) translateZ(12px) translateY(var(--evolve-lift-y, 0px));
      box-shadow:
        0 -4px 0 rgba(0,0,0,.62),
        0 -12px 24px -2px rgba(0,0,0,.60),
        0 -22px 40px -8px rgba(0,0,0,.40),
        0 -34px 56px -14px rgba(0,0,0,.26);
      animation: active-breathe-opponent 3.2s ease-in-out infinite;
    }
    .active-card.is-hit { animation: hit-shake .55s ease-out; }

    /* Breathing: animates only the outer glow; thickness layers stay constant */
    @keyframes active-breathe-player {
      0%, 100% { box-shadow:
        0 3px 0 rgba(0,0,0,.62),
        0 9px 22px rgba(0,0,0,.58),
        0 18px 34px rgba(0,0,0,.32); }
      50%       { box-shadow:
        0 4px 0 rgba(0,0,0,.66),
        0 12px 28px rgba(0,0,0,.62),
        0 24px 44px rgba(0,0,0,.36); }
    }
    @keyframes active-breathe-opponent {
      0%, 100% { box-shadow:
        0 3px 0 rgba(0,0,0,.62),
        0 9px 22px rgba(0,0,0,.58),
        0 18px 34px rgba(0,0,0,.32); }
      50%       { box-shadow:
        0 4px 0 rgba(0,0,0,.66),
        0 12px 28px rgba(0,0,0,.62),
        0 24px 44px rgba(0,0,0,.36); }
    }

    /* Stop breathing while selected; hit-shake takes priority via specificity */
    .active-card.selected.side-player { animation: none; }

    @media (prefers-reduced-motion: reduce) {
      .active-card.side-player, .active-card.side-opponent { animation: none; }
    }

    /* Highlight when player taps their own active. translateY var so the
       EvolutionOverlay lift composes if the active is selected at tap-time. */
    .active-card.selected.side-player {
      box-shadow:
        0 4px 0 rgba(0,0,0,.66),
        0 16px 34px -2px rgba(0,0,0,.70),
        0 30px 52px -8px rgba(0,0,0,.45);
      transform: perspective(900px) rotateX(-7deg) translateZ(22px) scale(1.06) translateY(var(--evolve-lift-y, 0px));
    }

    /* Hover: aumenta el lift 3D (mantiene el tilt base). */
    .active-card.side-player:hover:not(.selected):not(.is-hit) {
      transform: perspective(900px) rotateX(-7deg) translateZ(24px) scale(1.05) translateY(var(--evolve-lift-y, 0px));
      z-index: 10;
    }
    .active-card.side-opponent:hover:not(.selected):not(.is-hit) {
      transform: perspective(900px) rotateX(7deg) translateZ(24px) scale(1.05) translateY(var(--evolve-lift-y, 0px));
      z-index: 10;
    }
    .active-card.is-hit:hover { transform: none; }
    .active-card:focus-visible { outline: 2px solid #fff; outline-offset: 3px; }
    .active-card.drop-enabled.cdk-drop-list-dragging,
    .active-empty.drop-enabled.cdk-drop-list-dragging {
      border-color: #fbbf24;
      box-shadow: 0 0 20px rgba(251,191,36,.65), 0 0 0 1px #fbbf24 inset;
    }
    .active-card.drop-enabled.cdk-drop-list-receiving,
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
    }

    .card-back {
      position: absolute; inset: 0;
      background: linear-gradient(135deg, #1e3a5f 0%, #0d2244 50%, #1e3a5f 100%);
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

    /* ── HP bar (top edge) ──────────────────────────────────────────── */
    .hp-bar-track {
      position: absolute; top: 0; left: 0; right: 0;
      height: 5px;
      background: rgba(17, 24, 39, .85);
      border-radius: 10px 10px 0 0;
      overflow: hidden;
      z-index: 2;
    }
    .hp-bar-fill {
      height: 100%;
      border-radius: 0 3px 3px 0;
      transition: width .35s ease, background-color .35s;
    }

    /* ── HP badge (top-left pill) ───────────────────────────────────── */
    .hp-badge {
      position: absolute; top: 8px; left: 8px;
      display: flex; align-items: center; gap: 2px;
      background: rgba(255, 255, 255, 0.92);
      color: #111827;
      border-radius: 999px;
      padding: 2px 7px 2px 6px;
      font-weight: 800;
      font-size: .72rem;
      line-height: 1;
      z-index: 3;
      box-shadow: 0 2px 8px rgba(0,0,0,.5);
    }
    .hp-badge.hp-mid { background: rgba(251, 191, 36, 0.95); }
    .hp-badge.hp-low { background: rgba(239, 68, 68, 0.95); color: #fff; }
    .hp-badge__sep { opacity: .5; font-size: .6rem; }
    .hp-badge__max { font-weight: 500; font-size: .65rem; opacity: .75; }
    .hp-badge__type { margin-left: 3px; font-size: .75rem; line-height: 1; }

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
    .damage-badge__val { color: #fff; font-size: .8rem; font-weight: 800; line-height: 1.1; }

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
      font-size: .55rem; font-weight: 800;
      padding: 1px 4px; border-radius: 3px;
      color: #fff;
    }

    /* ── Misc badges ─────────────────────────────────────────────────── */
    .badge {
      position: absolute; top: 8px; right: 8px;
      font-size: .6rem; font-weight: 800;
      padding: 1px 5px; border-radius: 3px;
      z-index: 3;
    }
    .badge--ex   { background: #f59e0b; color: #000; }
    .badge--mega { background: #8b5cf6; color: #fff; }
    .badge--tool { background: rgba(0,0,0,.7); font-size: .8rem; }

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

    /* ── Damage floater ────────────────────────────────────────────── */
    .damage-floater {
      position: absolute;
      top: 38%; left: 50%;
      transform: translate(-50%, -50%);
      font-size: 2.2rem; font-weight: 900;
      color: #fff;
      text-shadow:
        0 0 10px rgba(239,68,68,.95),
        0 0 24px rgba(239,68,68,.7),
        0 3px 0 rgba(0,0,0,.7);
      animation: dmg-float .9s ease-out both;
      pointer-events: none;
      z-index: 5;
      white-space: nowrap;
      display: flex; align-items: baseline; gap: .35rem;
    }
    .damage-floater--weak  { color: #fde68a; }
    .damage-floater--resist { color: #bfdbfe; }
    .damage-floater .dmg-tag {
      font-size: .85rem; font-weight: 800;
      padding: 2px 5px; border-radius: 4px;
      background: rgba(0,0,0,.55);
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
      animation: ko-faint .85s ease-in forwards;
      pointer-events: none;
    }
    .active-card.is-koing.selected { animation: ko-faint .85s ease-in forwards; }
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
      animation: ko-flash-anim .42s ease-out forwards;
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
      font-family: 'Cinzel', 'Georgia', serif;
      font-weight: 900;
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
      animation: ko-text-anim .85s ease-out forwards;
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
      position: absolute;
      top: 46%; left: 50%;
      transform: translate(-50%, -50%);
      font-size: 1.55rem; font-weight: 900;
      color: #fff;
      pointer-events: none;
      z-index: 5;
      white-space: nowrap;
      display: flex; align-items: baseline; gap: .35rem;
      animation: status-float 1s ease-out both;
    }
    .status-floater[data-source="POISONED"] {
      text-shadow:
        0 0 10px rgba(168, 85, 247, .95),
        0 0 22px rgba(168, 85, 247, .65),
        0 2px 0 rgba(0, 0, 0, .7);
    }
    .status-floater[data-source="BURNED"] {
      text-shadow:
        0 0 10px rgba(249, 115, 22, .95),
        0 0 22px rgba(249, 115, 22, .65),
        0 2px 0 rgba(0, 0, 0, .7);
    }
    .status-floater__src {
      font-size: .68rem; font-weight: 800;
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
    .active-card.side-player.is-attacking {
      animation: attack-lunge-player .46s cubic-bezier(.4, 0, .25, 1.45) both !important;
      z-index: 10;
    }
    .active-card.side-opponent.is-attacking {
      animation: attack-lunge-opponent .46s cubic-bezier(.4, 0, .25, 1.45) both !important;
      z-index: 10;
    }
    @keyframes attack-lunge-player {
      0%   { transform: perspective(900px) rotateX(-7deg) translateZ(12px) translateY(0)     scale(1);    filter: brightness(1); }
      35%  { transform: perspective(900px) rotateX(-7deg) translateZ(22px) translateY(-22px) scale(1.05); filter: brightness(1.25); }
      55%  { transform: perspective(900px) rotateX(-7deg) translateZ(24px) translateY(-26px) scale(1.06); filter: brightness(1.35); }
      100% { transform: perspective(900px) rotateX(-7deg) translateZ(12px) translateY(0)     scale(1);    filter: brightness(1); }
    }
    @keyframes attack-lunge-opponent {
      0%   { transform: perspective(900px) rotateX(7deg)  translateZ(12px) translateY(0)    scale(1);    filter: brightness(1); }
      35%  { transform: perspective(900px) rotateX(7deg)  translateZ(22px) translateY(22px) scale(1.05); filter: brightness(1.25); }
      55%  { transform: perspective(900px) rotateX(7deg)  translateZ(24px) translateY(26px) scale(1.06); filter: brightness(1.35); }
      100% { transform: perspective(900px) rotateX(7deg)  translateZ(12px) translateY(0)    scale(1);    filter: brightness(1); }
    }
  `],
  host: { class: 'block' },
})
export class ActivePokemonComponent {
  readonly pokemon         = input<InPlayPokemonDTO | null>(null);
  readonly side            = input<'player' | 'opponent'>('player');
  readonly selected        = input<boolean>(false);
  readonly energySummaries = input<AttachedEnergySummary[]>([]);
  readonly dropListId      = input<string>('active-drop');
  readonly connectedLists  = input<string[]>([]);
  readonly dropEnabled     = input<boolean>(false);
  readonly dropAllowed     = input<(card: Card, target: InPlayPokemonDTO | null) => boolean>(() => false);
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

  readonly select         = output<InPlayPokemonDTO>();
  readonly zoomRequested  = output<string>();
  readonly cardDropped    = output<CdkDragDrop<unknown>>();

  readonly imageError = signal(false);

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

  constructor() {
    effect(() => {
      this.pokemon();
      this.imageError.set(false);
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
      this._hitTimer = setTimeout(() => this._activeHit.set(null), 900);
    });

    // KO trigger: when a KO event addressed to this pokemon arrives, play
    // the fainting effect for ~750ms. The BE removes the pokemon from state
    // shortly after, so the effect runs over the brief render window where
    // the slot still shows the doomed sprite.
    effect(() => {
      const ko = this.incomingKO();
      const p = this.pokemon();
      if (!ko || !p) return;
      if (ko.tick === this._lastAppliedKoTick) return;
      if (ko.targetInstanceId !== p.instanceId) return;
      this._lastAppliedKoTick = ko.tick;
      this._koing.set(true);
      if (this._koTimer) clearTimeout(this._koTimer);
      this._koTimer = setTimeout(() => this._koing.set(false), 850);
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
      this._statusTickTimer = setTimeout(() => this._statusTick.set(null), 1000);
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
      this._attacking.set(true);
      if (this._attackTimer) clearTimeout(this._attackTimer);
      this._attackTimer = setTimeout(() => this._attacking.set(false), 460);
    });
  }

  readonly primaryType = computed(() => this.pokemon()?.types?.[0] ?? null);

  typeIcon(type: string): string {
    return TYPE_ICON[type] ?? '◎';
  }

  primaryProvidedType(summary: AttachedEnergySummary): string {
    return summary.provides[0] || 'Colorless';
  }

  cardImageUrl(p: InPlayPokemonDTO): string {
    return p.imageSmallUrl ?? `/api/cards/${p.cardId}/image/small`;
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
    const damage = p.damage > 0 ? ` · ${p.damage} damage taken` : '';
    const energies = p.attachedEnergies.length > 0 ? ` · ${p.attachedEnergies.length} Energy card(s)` : '';
    if (this.side() === 'player') {
      return `${p.name} · Select Active${damage}${energies}`;
    }
    return `${p.name} opponent · View status${damage}${energies}`;
  }

  onContextMenu(event: MouseEvent, cardId: string): void {
    event.preventDefault();
    event.stopPropagation();
    this.zoomRequested.emit(cardId);
  }

  onDrop(event: CdkDragDrop<unknown>): void {
    if (!this.dropEnabled()) return;
    this.cardDropped.emit(event);
  }
}
