import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  OnDestroy,
  output,
  signal,
} from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { CdkDrag, CdkDropList, CdkDragDrop } from '@angular/cdk/drag-drop';
import { AttachedEnergySummary, InPlayPokemonDTO, StatusCondition } from '../game-board/game.models';
import { DamageEventVM, KoEventVM, StatusAppliedVM } from '../game-board/websocket.service';
import { Card } from '../../../shared/models/card.models';
import { energyIconUrl } from '../utils/energy-icon.utils';
import { AttachedEnergyPipComponent } from '../components/attached-energy-pip/attached-energy-pip.component';

const BENCH_SIZE = 5;

const STATUS_LABEL: Record<StatusCondition, string> = {
  [StatusCondition.POISONED]: 'PSN',
  [StatusCondition.BURNED]:   'BRN',
  [StatusCondition.PARALYZED]:'PAR',
  [StatusCondition.ASLEEP]:   'SLP',
  [StatusCondition.CONFUSED]: 'CNF',
};

const STATUS_COLOR: Record<StatusCondition, string> = {
  [StatusCondition.POISONED]: '#a855f7',
  [StatusCondition.BURNED]:   '#f97316',
  [StatusCondition.PARALYZED]:'#eab308',
  [StatusCondition.ASLEEP]:   '#6366f1',
  [StatusCondition.CONFUSED]: '#ec4899',
};

/**
 * Five-slot bench for one side of the board.
 *
 * Player side  → CdkDropList enabled, interactive clicks, blue glow on occupied slots.
 * Opponent side → no drop targets, click dispatches slotSelected for targeting, red glow.
 *
 * Each occupied slot shows: card image, HP pill, energy pips, status chips.
 * Empty slots show a dashed border placeholder.
 */
@Component({
  selector: 'app-bench-zone',
  standalone: true,
  imports: [TranslatePipe, CdkDropList, AttachedEnergyPipComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bench" [class.bench--highlight]="highlight()">
      @for (slot of slots(); track $index) {
        <div
          cdkDropList
          [id]="dropListId($index)"
          [cdkDropListConnectedTo]="side() === 'player' ? connectedLists() : []"
          [cdkDropListEnterPredicate]="dropPredicates()[$index]"
          (cdkDropListDropped)="onDrop($event, $index)"
          class="bench-slot"
          [class.bench-slot--occupied]="!!slot"
          [class.bench-slot--selected]="selectedIndex() === $index"
          [class.bench-slot--player]="side() === 'player'"
          [class.bench-slot--opponent]="side() === 'opponent'"
          [class.bench-slot--landing]="landingSlotIndex() === $index"
          [class.bench-slot--suppress-hover-lift]="suppressHoverLift()"
          [class.bench-slot--face-down]="!!slot && faceDown()"
          [class.bench-slot--revealing]="!!slot && revealing()"
          [style.--flip-delay]="$index * 70 + 'ms'"
          [class.bench-slot--hit]="!!slotHit($index)"
          [class.bench-slot--koing]="slotKoing($index)"
          [attr.data-tooltip]="slot ? (faceDown() ? null : benchTooltip(slot)) : emptyTooltip()"
          [attr.aria-label]="slot ? (faceDown() ? 'Pokémon en Banca boca abajo' : benchTooltip(slot)) : emptyTooltip()"
          (click)="slot && onSlotClick(slot, $index)"
          (contextmenu)="slot && onSlotContextMenu($event, slot)"
        >
          @if (slot) {
            @if (faceDown() || revealing()) {
              <img
                class="setup-card-back"
                [class.setup-card-back--revealing]="revealing()"
                src="/card-back.png"
                alt="Carta de Pokémon en Banca boca abajo"
                draggable="false"
              />
            }
            <button
              class="bench-zoom"
              type="button"
              [attr.aria-label]="('GAME.BOARD.VIEW_DETAILS' | translate) + ' ' + slot.name"
              title="{{ 'GAME.BOARD.VIEW_DETAILS' | translate }}"
              (click)="onZoomClick($event, slot)">
              🔍
            </button>

            <!-- Card image -->
            @if (!imageErrors()[$index]) {
              <img
                class="bench-card-img"
                [src]="cardImageUrl(slot)"
                [alt]="slot.name"
                loading="lazy"
                draggable="false"
                (error)="onImageError($index)"
              />
            } @else {
              <div class="bench-card-back">
                <span class="bench-card-back-name">{{ slot.name }}</span>
              </div>
            }

            <!-- HP badge -->
            <div
              class="hp-corner"
              [class.hp-low]="hpPercent(slot) <= 25"
              [class.hp-mid]="hpPercent(slot) <= 50 && hpPercent(slot) > 25"
            >
              <span class="hp-corner__label">HP</span>
              <span class="hp-corner__value">{{ slot.currentHp }}/{{ slot.maxHp }}</span>
            </div>

            <!-- Damage indicator (right side, only when damaged) -->
            @if (slot.damage > 0) {
              <div class="bench-damage">▼{{ slot.damage }}</div>
            }

            <!-- Energies (bottom-left) -->
            @if (slot.attachedEnergies.length > 0) {
              <div class="bench-energies">
                @if (energySummaries(slot).length > 0) {
                  @for (summary of energySummaries(slot); track $index) {
                    <app-attached-energy-pip [summary]="summary" variant="bench" />
                  }
                } @else {
                  @for (e of slot.attachedEnergies; track $index) {
                    <span class="bench-energy-pip" [title]="e">
                      <img
                        class="bench-energy-pip__icon"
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
            @if (slot.statusConditions.length > 0) {
              <div class="bench-statuses">
                @for (s of slot.statusConditions; track s) {
                  <span class="bench-status" [style.background-color]="statusColor(s)">{{ statusLabel(s) }}</span>
                }
              </div>
            }

            <!-- KO flash overlay -->
            @if (slotKoing($index)) {
              <div class="bench-ko-flash"></div>
              <div class="bench-ko-text">KO!</div>
            }

            <!-- Status APPLIED announce -->
            @if (slotStatusApplied($index); as sa) {
              <div class="bench-status-applied-tint" [attr.data-cond]="sa.condition"></div>
              <div class="bench-status-applied-banner" [attr.data-cond]="sa.condition">
                <span class="bench-status-applied-banner__tag">{{ statusTag(sa.condition) }}</span>
              </div>
            }

            <!-- Damage floater (-XX) shown for ~900ms after a hit -->
            @if (slotHit($index); as h) {
              <div class="bench-damage-floater"
                   [class.bench-damage-floater--weak]="h.weaknessApplied"
                   [class.bench-damage-floater--resist]="h.resistanceApplied">
                -{{ h.finalDamage }}
                @if (h.weaknessApplied) { <span class="bench-dmg-tag">×2</span> }
                @if (h.resistanceApplied) { <span class="bench-dmg-tag">−20</span> }
              </div>
            }

          } @else {
            <!-- Empty slot placeholder -->
            <div class="bench-empty">
              <span class="bench-empty__label">{{ 'GAME.BOARD.BENCH' | translate }}</span>
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    :host { display: block; }

    .bench-slot--face-down { cursor: default; }
    .bench-slot--face-down > :not(.setup-card-back) { visibility: hidden; }
    .bench-slot--revealing {
      animation: setup-bench-card-flip 620ms cubic-bezier(.2, .75, .25, 1) both;
      animation-delay: var(--flip-delay, 0ms);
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
      animation: setup-bench-card-back-hide 620ms step-end both;
      animation-delay: var(--flip-delay, 0ms);
      pointer-events: none;
    }
    @keyframes setup-bench-card-flip {
      0% { transform: perspective(700px) rotateY(0deg); }
      50% { transform: perspective(700px) rotateY(-90deg) scale(.97); }
      100% { transform: perspective(700px) rotateY(0deg); }
    }
    @keyframes setup-bench-card-back-hide {
      0%, 49% { visibility: visible; }
      50%, 100% { visibility: hidden; }
    }
    @media (prefers-reduced-motion: reduce) {
      .bench-slot--revealing,
      .setup-card-back--revealing {
        animation-duration: 1ms;
        animation-delay: 0ms;
      }
    }

    /* ── Bench row ──────────────────────────────────────────────────── */
    .bench {
      display: flex;
      flex-direction: row;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 4px;
      border-radius: 8px;
      height: 100%;
      box-sizing: border-box;
    }
    .bench--highlight .bench-slot--player {
      border-color: var(--cta-yellow) !important;
      box-shadow: 0 0 14px rgba(251, 191, 36, 0.65) !important;
    }

    /* ── Slot ────────────────────────────────────────────────────────
       Height drives size: slots fill zone height, width comes from
       aspect-ratio. flex: 0 0 auto prevents width-stretching. */
    .bench-slot {
      flex: 0 0 auto;
      width: var(--bench-card-w, 100px);
      height: auto;
      aspect-ratio: 2.5 / 3.5;
      position: relative;
      border-radius: 8px;
      overflow: visible;
      border: 2px solid rgba(255,255,255,0.1);
      background: rgba(0,0,0,0.2);
      transition: transform .15s ease, border-color .15s ease, box-shadow .15s ease;
    }
    .bench-slot::after {
      content: attr(data-tooltip);
      position: absolute;
      left: 50%;
      bottom: calc(100% + 8px);
      width: max-content;
      max-width: 220px;
      transform: translate(-50%, 8px);
      padding: 6px 8px;
      border: 1px solid rgba(251, 191, 36, .65);
      border-radius: 6px;
      background: rgba(8, 13, 28, .96);
      color: #f8fafc;
      font-size: .64rem;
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
    :host(.side--opponent) .bench-slot::after,
    .bench-slot--opponent::after {
      top: calc(100% + 8px);
      bottom: auto;
      transform: translate(-50%, -8px);
    }
    .bench-slot:hover::after {
      opacity: 1;
      transform: translate(-50%, 0);
    }
    .bench-slot--occupied { cursor: pointer; }
    /* Force every descendant (img, badges, HP bar, energies, statuses)
       to inherit the slot's pointer cursor — some browsers reset cursor
       on <img> and absolutely-positioned overlays. <button> excluded so
       the bench-zoom button keeps its own explicit cursor. */
    .bench-slot--occupied *:not(button) { cursor: inherit; }

    /* Keep the interactive surface in 2D. Perspective/rotateX made the painted
       card diverge from the browser's pointer hitbox on some viewport scales. */
    .bench-slot--occupied.bench-slot--player {
      border-color: rgba(147, 197, 253, 0.65);
      /* --evolve-lift-y is tweened by EvolutionOverlayService to raise the slot
         during evolution; keep it composed with the stable hit surface. */
      transform: translateY(var(--evolve-lift-y, 0px));
      box-shadow:
        0 1px 0 0 #a07c18,
        0 3px 0 0 rgba(0,0,0,.78),
        0 10px 22px -2px rgba(0,0,0,.65),
        0 18px 36px -8px rgba(0,0,0,.55);
    }
    .bench-slot--occupied.bench-slot--opponent {
      border-color: rgba(252, 165, 165, 0.65);
      transform: translateY(var(--evolve-lift-y, 0px));
      box-shadow:
        0 -1px 0 0 #8b1a1a,
        0 -3px 0 0 rgba(0,0,0,.65),
        0 -10px 20px -2px rgba(0,0,0,.50),
        0 -18px 32px -8px rgba(0,0,0,.42);
    }

    /* Hover remains a 2D scale + glow, so the element and its hitbox use the
       same geometry. Evolution lift still composes at tap-time. */
    .bench-slot--occupied:not(.bench-slot--suppress-hover-lift):hover.bench-slot--player {
      transform: translateY(var(--evolve-lift-y, 0px)) scale(1.10);
      border-color: #93c5fd;
      box-shadow:
        0 1px 0 0 #a07c18,
        0 4px 0 0 rgba(0,0,0,.80),
        0 16px 30px -2px rgba(0,0,0,.70),
        0 28px 48px -10px rgba(0,0,0,.55),
        0 0 22px rgba(147,197,253,0.80);
      z-index: 10;
    }
    .bench-slot--occupied:not(.bench-slot--suppress-hover-lift):hover.bench-slot--opponent {
      transform: translateY(var(--evolve-lift-y, 0px)) scale(1.10);
      border-color: #fca5a5;
      box-shadow:
        0 -1px 0 0 #8b1a1a,
        0 -3px 0 0 rgba(0,0,0,.65),
        0 -14px 26px -2px rgba(0,0,0,.55),
        0 -24px 42px -10px rgba(0,0,0,.45),
        0 0 22px rgba(252,165,165,0.80);
      z-index: 10;
    }

    /* Entry animations (Fase 7a) */
    @keyframes bench-enter-player {
      from { transform: translateY(18px) scale(.88); }
      to   { transform: translateY(0) scale(1); }
    }
    @keyframes bench-enter-opponent {
      from { transform: translateY(-18px) scale(.88); }
      to   { transform: translateY(0) scale(1); }
    }

    @media (prefers-reduced-motion: reduce) {
      .bench-slot--occupied.bench-slot--player,
      .bench-slot--occupied.bench-slot--opponent { animation: none; }
    }

    /* GSAP flight is rendering a clone over this slot; hide the real card until it lands. */
    .bench-slot--landing > * { opacity: 0 !important; }
    .bench-slot--landing.bench-slot--occupied { animation: none !important; }

    /* Selected (my bench, awaiting replacement) */
    .bench-slot--selected {
      border-color: var(--cta-yellow) !important;
      box-shadow: 0 0 16px rgba(251, 191, 36, 0.7) !important;
      transform: scale(1.08) translateY(var(--evolve-lift-y, 0px)) !important;
    }

    /* ── Card image ─────────────────────────────────────────────────── */
    .bench-card-img {
      position: absolute; inset: 0;
      width: 100%; height: 100%;
      object-fit: cover;
      border-radius: 6px;
      display: block;
      pointer-events: none;
      user-select: none;
      -webkit-user-drag: none;
    }

    /* ── Card back (fallback) ───────────────────────────────────────── */
    .bench-card-back {
      position: absolute; inset: 0;
      background: #05070c url('/card-back.png') center / cover no-repeat;
      display: flex; align-items: center; justify-content: center;
      border-radius: 6px;
    }
    .bench-card-back-name {
      font-size: .5rem; color: rgba(255,255,255,.5);
      text-align: center; padding: 2px; word-break: break-word;
    }

    /* ── Numeric HP, same format as active card ─────────────────────── */
    .hp-corner {
      position: absolute;
      top: 6px;
      right: 4px;
      display: inline-flex;
      align-items: baseline;
      gap: 3px;
      max-width: calc(100% - 8px);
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

    /* ── Damage indicator ───────────────────────────────────────────── */
    .bench-damage {
      position: absolute; top: 28px; right: 4px;
      background: rgba(0,0,0,.75);
      border: 1px solid #f87171;
      border-radius: 4px;
      color: #fca5a5;
      font-size: .55rem;
      font-weight: 600;
      padding: 1px 3px;
      z-index: 3;
    }

    /* ── Card detail action ─────────────────────────────────────────── */
    .bench-zoom {
      position: absolute;
      top: 4px;
      left: 4px;
      z-index: 5;
      width: 20px;
      height: 20px;
      display: grid;
      place-items: center;
      border: 1px solid rgba(255,255,255,.32);
      border-radius: 999px;
      background: rgba(5, 9, 20, .82);
      color: #f8fafc;
      font-size: .68rem;
      line-height: 1;
      cursor: pointer;
      box-shadow: 0 2px 8px rgba(0,0,0,.42);
      opacity: .84;
      transition: opacity .12s ease, transform .12s ease, border-color .12s ease;
    }
    .bench-zoom:hover,
    .bench-zoom:focus-visible {
      opacity: 1;
      transform: scale(1.08);
      border-color: var(--cta-yellow, #fbbf24);
      outline: none;
    }

    /* ── Energies (bottom-left) ─────────────────────────────────────── */
    .bench-energies {
      position: absolute; bottom: 4px; left: 3px;
      display: flex; flex-wrap: wrap; gap: 2px;
      z-index: 3;
    }
    .bench-energy-pip {
      width: 18px; height: 18px;
      background: rgba(0,0,0,.75);
      border: 1px solid rgba(255,255,255,.2);
      border-radius: 50%;
      display: grid; place-items: center;
      font-size: .78rem;
      line-height: 1;
      animation: energy-pip-pop .55s cubic-bezier(.2,.78,.22,1) both;
    }
    .bench-energy-pip__icon {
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
    .bench-statuses {
      position: absolute; bottom: 4px; right: 3px;
      display: flex; flex-wrap: wrap; gap: 1px; justify-content: flex-end;
      z-index: 3;
    }
    .bench-status {
      font-size: .5rem; font-weight: 600;
      padding: 1px 3px; border-radius: 2px;
      color: #fff;
    }

    /* ── Empty slot ─────────────────────────────────────────────────── */
    .bench-empty {
      position: absolute; inset: 0;
      display: flex; align-items: center; justify-content: center;
    }
    .bench-empty__label {
      font-size: .55rem; color: rgba(255,255,255,.25);
      letter-spacing: .08em;
    }

    /* ── Hit shake + damage floater (mirrors active-pokemon styling, sized
         down for bench slot) ─────────────────────────────────────────── */
    .bench-slot--hit { animation: bench-hit-shake .5s ease-out; }
    @keyframes bench-hit-shake {
      0%   { transform: translate(0,0) rotate(0); }
      15%  { transform: translate(-4px,1px) rotate(-1.6deg); }
      35%  { transform: translate(4px,-1px) rotate(1.6deg); }
      55%  { transform: translate(-3px,1px) rotate(-1deg); }
      75%  { transform: translate(2px,0) rotate(.6deg); }
      100% { transform: translate(0,0) rotate(0); }
    }

    .bench-damage-floater {
      position: absolute;
      top: 38%; left: 50%;
      transform: translate(-50%, -50%);
      font-size: 1.5rem; font-weight: 700;
      color: #fff;
      text-shadow:
        0 0 8px rgba(239,68,68,.95),
        0 0 18px rgba(239,68,68,.7),
        0 2px 0 rgba(0,0,0,.7);
      animation: bench-dmg-float .9s ease-out both;
      pointer-events: none;
      z-index: 5;
      white-space: nowrap;
      display: flex; align-items: baseline; gap: .25rem;
    }
    .bench-damage-floater--weak  { color: #fde68a; }
    .bench-damage-floater--resist { color: #bfdbfe; }
    .bench-damage-floater .bench-dmg-tag {
      font-size: .6rem; font-weight: 600;
      padding: 1px 4px; border-radius: 3px;
      background: rgba(0,0,0,.55);
    }
    @keyframes bench-dmg-float {
      0%   { opacity: 0; transform: translate(-50%, -10%) scale(.55); }
      20%  { opacity: 1; transform: translate(-50%, -50%) scale(1.12); }
      60%  { opacity: 1; transform: translate(-50%, -70%) scale(1); }
      100% { opacity: 0; transform: translate(-50%, -120%) scale(.92); }
    }

    /* ── KO fainting effect (scaled down for bench slot) ──────────────── */
    .bench-slot--koing {
      animation: bench-ko-faint .85s ease-in forwards;
      pointer-events: none;
      z-index: 4;
    }
    @keyframes bench-ko-faint {
      0%   { transform: translate(0,0) rotate(0); filter: none; }
      8%   { transform: translate(-5px,1px) rotate(-2.4deg); filter: brightness(1.4); }
      18%  { transform: translate(5px,-1px) rotate(2.4deg); filter: brightness(1.3); }
      28%  { transform: translate(-4px,1px) rotate(-1.6deg); filter: brightness(1.1); }
      40%  { transform: translate(0,0) rotate(0); filter: none; }
      60%  { transform: translate(0,3px) rotate(-2deg) scale(.97); filter: grayscale(.4) brightness(.85); }
      80%  { transform: translate(0,12px) rotate(-7deg) scale(.9); filter: grayscale(.7) brightness(.55); opacity: .55; }
      100% { transform: translate(0,20px) rotate(-10deg) scale(.85); filter: grayscale(1) brightness(.35); opacity: 0; }
    }
    .bench-ko-flash {
      position: absolute;
      inset: 0;
      background: white;
      border-radius: inherit;
      opacity: 0;
      pointer-events: none;
      z-index: 6;
      animation: bench-ko-flash-anim .42s ease-out forwards;
      mix-blend-mode: screen;
    }
    @keyframes bench-ko-flash-anim {
      0%   { opacity: 0; }
      30%  { opacity: .92; }
      100% { opacity: 0; }
    }
    .bench-ko-text {
      position: absolute;
      top: 32%; left: 50%;
      transform: translate(-50%, -50%) scale(.5);
      font-family: var(--font-family-base);
      font-weight: 700;
      font-size: 1.6rem;
      color: #fff;
      letter-spacing: 2px;
      text-shadow:
        0 0 10px rgba(239, 68, 68, .95),
        0 0 22px rgba(239, 68, 68, .7),
        0 2px 0 rgba(0, 0, 0, .8);
      pointer-events: none;
      z-index: 7;
      opacity: 0;
      animation: bench-ko-text-anim .85s ease-out forwards;
    }
    @keyframes bench-ko-text-anim {
      0%   { opacity: 0; transform: translate(-50%, -50%) scale(.5); }
      20%  { opacity: 1; transform: translate(-50%, -50%) scale(1.2); }
      45%  { opacity: 1; transform: translate(-50%, -50%) scale(1); }
      100% { opacity: 0; transform: translate(-50%, -90%) scale(.9); }
    }

    /* ── Bench status applied (scaled down — only the tag pill, no name) ── */
    .bench-status-applied-tint {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      pointer-events: none;
      z-index: 4;
      mix-blend-mode: screen;
      opacity: 0;
      animation: bench-status-applied-tint-anim 1.1s ease-out forwards;
    }
    .bench-status-applied-tint[data-cond="POISONED"]  { background: #a855f7; }
    .bench-status-applied-tint[data-cond="BURNED"]    { background: #f97316; }
    .bench-status-applied-tint[data-cond="PARALYZED"] { background: #eab308; }
    .bench-status-applied-tint[data-cond="ASLEEP"]    { background: #6366f1; }
    .bench-status-applied-tint[data-cond="CONFUSED"]  { background: #ec4899; }
    @keyframes bench-status-applied-tint-anim {
      0%   { opacity: 0; }
      18%  { opacity: .65; }
      55%  { opacity: .35; }
      100% { opacity: 0; }
    }

    /* ── Evolution Glow (CSS Animation adapter) ───────────────────────── */
    .bench-slot.evolution-glow-fx::before {
      content: '';
      position: absolute;
      inset: -14px;
      border-radius: 12px;
      pointer-events: none;
      z-index: -1;
      border: 1px solid rgba(192, 132, 252, 0);
      box-shadow: 
        0 0 18px 8px rgba(168, 85, 247, 0),
        0 0 42px 18px rgba(126, 34, 206, 0),
        0 0 80px 30px rgba(109, 40, 217, 0),
        inset 0 0 16px 4px rgba(216, 180, 254, 0);
      animation: bench-evolution-glow-pulse 2.4s ease-out both;
    }

    @keyframes bench-evolution-glow-pulse {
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

    .bench-status-applied-banner {
      --status-accent: var(--gold, #c9a227);
      position: absolute;
      top: 50%; left: 50%;
      transform: translate(-50%, -50%);
      padding: 3px 8px;
      border-radius: 8px;
      background: color-mix(in srgb, var(--status-accent) 8%, rgba(15,15,26,.96));
      border: 1px solid color-mix(in srgb, var(--status-accent) 28%, transparent);
      pointer-events: none;
      z-index: 6;
      animation: bench-status-applied-banner-anim 1.1s ease-out both;
    }
    .bench-status-applied-banner[data-cond="POISONED"]  { --status-accent: #a855f7; }
    .bench-status-applied-banner[data-cond="BURNED"]    { --status-accent: #f97316; }
    .bench-status-applied-banner[data-cond="PARALYZED"] { --status-accent: #eab308; }
    .bench-status-applied-banner[data-cond="ASLEEP"]    { --status-accent: #6366f1; }
    .bench-status-applied-banner[data-cond="CONFUSED"]  { --status-accent: #ec4899; }

    .bench-status-applied-banner__tag {
      font-family: var(--font-family-base);
      font-weight: 700;
      font-size: .68rem;
      letter-spacing: 1.5px;
      color: #fff;
      text-shadow: none;
    }
    @keyframes bench-status-applied-banner-anim {
      0%   { opacity: 0; transform: translate(-50%, -50%) scale(.5); }
      18%  { opacity: 1; transform: translate(-50%, -50%) scale(1.2); }
      35%  { opacity: 1; transform: translate(-50%, -50%) scale(1); }
      80%  { opacity: 1; transform: translate(-50%, -50%) scale(1); }
      100% { opacity: 0; transform: translate(-50%, -90%) scale(.95); }
    }

    @media (max-width: 820px) {
      .bench {
        gap: 4px;
        padding: 3px;
      }

      .bench-slot {
        border-width: 1px;
        border-radius: 6px;
      }

      .bench-slot:hover::after {
        opacity: 0;
      }

      .bench-zoom {
        width: 24px;
        height: 24px;
        font-size: .72rem;
      }

      .hp-corner {
        min-width: 34px;
        padding: 2px 4px;
      }

      .hp-corner__label {
        display: none;
      }

      .hp-corner__value,
      .bench-damage {
        font-size: .58rem;
      }

      .bench-energies,
      .bench-statuses {
        gap: 1px;
      }

      .bench-energy-pip {
        width: 12px;
        height: 12px;
      }

      .bench-status {
        min-width: 15px;
        height: 13px;
        padding: 0 2px;
        font-size: .44rem;
      }

      .bench-empty__label {
        font-size: .5rem;
        letter-spacing: .08em;
      }
    }

    @media (max-width: 640px) {
      .bench {
        gap: 2px;
        padding: 2px;
      }

      .bench-slot {
        border-radius: 5px;
      }

      .bench-zoom {
        top: 2px;
        right: 2px;
        width: 22px;
        height: 22px;
      }

      .hp-corner {
        min-width: 28px;
        border-radius: 5px;
      }

      .hp-corner__value,
      .bench-damage {
        font-size: .5rem;
      }

      .bench-energy-pip {
        width: 10px;
        height: 10px;
      }

      .bench-status {
        min-width: 13px;
        height: 11px;
        font-size: .38rem;
      }

      .bench-empty__label {
        display: none;
      }
    }
  `],
  host: { class: 'block h-full' },
})
export class BenchZoneComponent implements OnDestroy {
  readonly energyIconUrl = energyIconUrl;

  private readonly translate = inject(TranslateService);

  readonly bench          = input<InPlayPokemonDTO[]>([]);
  readonly faceDown       = input<boolean>(false);
  readonly energySummariesByPokemon = input<Record<string, AttachedEnergySummary[]>>({});
  readonly connectedLists = input<string[]>([]);
  readonly selectedIndex  = input<number>(-1);
  readonly idPrefix       = input<string>('bench');
  readonly highlight      = input<boolean>(false);
  readonly side           = input<'player' | 'opponent'>('player');
  readonly dropAllowed    = input<(card: Card, slotIndex: number) => boolean>(() => false);
  readonly landingSlotIndex = input<number | null>(null);
  readonly suppressHoverLift = input<boolean>(false);
  /** Last damage event from WebSocketService. Slot shows hit shake + floater
   *  when tick changes AND defenderId matches the slot's instanceId. */
  readonly incomingHit    = input<DamageEventVM | null>(null);
  /** Last KO event. Slot plays a fainting effect when targetInstanceId matches. */
  readonly incomingKO     = input<KoEventVM | null>(null);
  /** Last STATUS_APPLIED event. Slot plays a colored flash + announce banner. */
  readonly incomingStatusApplied = input<StatusAppliedVM | null>(null);

  energySummaries(pokemon: InPlayPokemonDTO): AttachedEnergySummary[] {
    return this.energySummariesByPokemon()[pokemon.instanceId] ?? [];
  }

  // Per-slot active hit (cleared after the animation window).
  private readonly _activeHits = signal<(DamageEventVM | null)[]>(Array(BENCH_SIZE).fill(null));
  private _lastAppliedTick = -1;
  private readonly _hitTimers: (ReturnType<typeof setTimeout> | null)[] = Array(BENCH_SIZE).fill(null);

  // Per-slot KO animation flag (cleared after ~850ms).
  private readonly _koingSlots = signal<boolean[]>(Array(BENCH_SIZE).fill(false));
  private _lastAppliedKoTick = -1;
  private readonly _koTimers: (ReturnType<typeof setTimeout> | null)[] = Array(BENCH_SIZE).fill(null);

  // Per-slot status-applied event (cleared after ~1100ms).
  private readonly _statusAppliedSlots = signal<(StatusAppliedVM | null)[]>(Array(BENCH_SIZE).fill(null));
  private _lastAppliedStatusAppliedTick = -1;
  private readonly _statusAppliedTimers: (ReturnType<typeof setTimeout> | null)[] = Array(BENCH_SIZE).fill(null);

  readonly slotSelected = output<{ pokemon: InPlayPokemonDTO; index: number }>();
  readonly cardDropped  = output<{ event: CdkDragDrop<unknown>; slotIndex: number }>();
  readonly zoomRequested = output<{ cardId: string; pokemon: InPlayPokemonDTO }>();

  readonly imageErrors = signal<boolean[]>(Array(BENCH_SIZE).fill(false));
  readonly revealing = signal(false);
  private _wasFaceDown = false;
  private _revealTimer: ReturnType<typeof setTimeout> | null = null;

  onSlotClick(pokemon: InPlayPokemonDTO, index: number): void {
    if (!this.faceDown()) this.slotSelected.emit({ pokemon, index });
  }

  onSlotContextMenu(event: MouseEvent, pokemon: InPlayPokemonDTO): void {
    if (this.faceDown()) {
      event.preventDefault();
      return;
    }
    this.onContextMenu(event, pokemon);
  }

  constructor() {
    effect(() => {
      const concealed = this.faceDown();
      if (this._wasFaceDown && !concealed) {
        this.revealing.set(true);
        if (this._revealTimer) clearTimeout(this._revealTimer);
        this._revealTimer = setTimeout(() => {
          this.revealing.set(false);
          this._revealTimer = null;
        }, 1000);
      }
      this._wasFaceDown = concealed;
    });

    effect(() => {
      // Reset image errors when bench changes.
      this.bench();
      this.imageErrors.set(Array(BENCH_SIZE).fill(false));
    });

    // Damage trigger: when a new tick arrives targeting any of this bench's
    // pokemon, light up that slot with the shake + floater.
    effect(() => {
      const hit = this.incomingHit();
      if (!hit) return;
      if (hit.tick === this._lastAppliedTick) return;
      const idx = this.bench().findIndex((p) => p.instanceId === hit.defenderId);
      if (idx < 0) return;
      this._lastAppliedTick = hit.tick;
      this._activeHits.update((arr) => {
        const next = [...arr];
        next[idx] = hit;
        return next;
      });
      if (this._hitTimers[idx]) clearTimeout(this._hitTimers[idx]!);
      this._hitTimers[idx] = setTimeout(() => {
        this._activeHits.update((arr) => {
          const next = [...arr];
          next[idx] = null;
          return next;
        });
        this._hitTimers[idx] = null;
      }, 1000);
    });

    // KO trigger: bench-side KO (bench damage from abilities/effects).
    effect(() => {
      const ko = this.incomingKO();
      if (!ko) return;
      if (ko.tick === this._lastAppliedKoTick) return;
      const idx = this.bench().findIndex((p) => p.instanceId === ko.targetInstanceId);
      if (idx < 0) return;
      this._lastAppliedKoTick = ko.tick;
      this._koingSlots.update((arr) => {
        const next = [...arr];
        next[idx] = true;
        return next;
      });
      if (this._koTimers[idx]) clearTimeout(this._koTimers[idx]!);
      this._koTimers[idx] = setTimeout(() => {
        this._koingSlots.update((arr) => {
          const next = [...arr];
          next[idx] = false;
          return next;
        });
        this._koTimers[idx] = null;
      }, 1100);
    });

    // Status applied: tint + announce banner on the affected slot. Rare on
    // bench (most statuses target active) but possible via abilities.
    effect(() => {
      const ev = this.incomingStatusApplied();
      if (!ev) return;
      if (ev.tick === this._lastAppliedStatusAppliedTick) return;
      const idx = this.bench().findIndex((p) => p.instanceId === ev.targetInstanceId);
      if (idx < 0) return;
      this._lastAppliedStatusAppliedTick = ev.tick;
      this._statusAppliedSlots.update((arr) => {
        const next = [...arr];
        next[idx] = ev;
        return next;
      });
      if (this._statusAppliedTimers[idx]) clearTimeout(this._statusAppliedTimers[idx]!);
      this._statusAppliedTimers[idx] = setTimeout(() => {
        this._statusAppliedSlots.update((arr) => {
          const next = [...arr];
          next[idx] = null;
          return next;
        });
        this._statusAppliedTimers[idx] = null;
      }, 1200);
    });
  }

  ngOnDestroy(): void {
    if (this._revealTimer) clearTimeout(this._revealTimer);
  }

  slotHit(index: number): DamageEventVM | null {
    return this._activeHits()[index] ?? null;
  }

  slotKoing(index: number): boolean {
    return this._koingSlots()[index] ?? false;
  }

  slotStatusApplied(index: number): StatusAppliedVM | null {
    return this._statusAppliedSlots()[index] ?? null;
  }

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

  readonly slots = computed((): (InPlayPokemonDTO | null)[] => {
    const b = this.bench();
    return Array.from({ length: BENCH_SIZE }, (_, i) => b[i] ?? null);
  });

  readonly dropPredicates = computed(() =>
    Array.from({ length: BENCH_SIZE }, (_, index) => (drag: CdkDrag<unknown>): boolean => {
      const card = drag.data as Card | undefined;
      return this.side() === 'player' && !!card?.id && this.dropAllowed()(card, index);
    })
  );

  dropListId(index: number): string {
    const pokemon = this.bench()[index];
    return pokemon ? `${this.idPrefix()}-${pokemon.instanceId}` : `${this.idPrefix()}-${index}`;
  }

  onDrop(event: CdkDragDrop<unknown>, slotIndex: number): void {
    this.cardDropped.emit({ event, slotIndex });
  }

  onImageError(index: number): void {
    this.imageErrors.update(errors => {
      const next = [...errors];
      next[index] = true;
      return next;
    });
  }

  onZoomClick(event: MouseEvent, pokemon: InPlayPokemonDTO): void {
    event.stopPropagation();
    event.preventDefault();
    this.zoomRequested.emit({ cardId: pokemon.cardId, pokemon });
  }

  onContextMenu(event: MouseEvent, pokemon: InPlayPokemonDTO): void {
    event.preventDefault();
    event.stopPropagation();
    this.zoomRequested.emit({ cardId: pokemon.cardId, pokemon });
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

  benchTooltip(p: InPlayPokemonDTO): string {
    return this.translate.instant('GAME.BOARD.CARD_INTERACTION_TOOLTIP', { name: p.name });
  }

  emptyTooltip(): string {
    return this.side() === 'player'
      ? this.translate.instant('GAME.BOARD.OPEN_BENCH_SLOT')
      : this.translate.instant('GAME.BOARD.OPPONENT_BENCH_EMPTY');
  }
}
