import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
} from '@angular/core';
import { ActionType, AttachedEnergySummary, GameAction, InPlayPokemonDTO } from '../game-board/game.models';
import { RetreatDialogComponent } from '../components/retreat-dialog/retreat-dialog.component';
import { TranslatePipe } from '@ngx-translate/core';

/**
 * Action rail — hexagonal END TURN as the primary CTA, secondary buttons stacked.
 * Contextual blocks (SETUP, AWAIT_FIRST_PLAYER_CHOICE, awaitingPrize, awaitingReplacement)
 * render centered overlays inside the rail container.
 */
@Component({
  selector: 'app-action-buttons',
  imports: [TranslatePipe, RetreatDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Fixed primary CTA: it appears only on my turn but never changes position. -->
    @if (canShowEndTurn()) {
      <div class="end-turn-fixed">
        <button
          class="btn-hex"
          type="button"
          [disabled]="actionLocked()"
          [attr.aria-busy]="actionLocked()"
          (click)="endTurn()">
          <span class="line1">{{ 'GAME.BOARD.END_TURN_LINE1' | translate }}</span><span class="line2">{{ 'GAME.BOARD.END_TURN_LINE2' | translate }}</span>
        </button>
      </div>
    }

    <div class="rail">
      <!-- Secondary actions: visible during my own main / attack phase. -->
      @if (canShowSecondaryActions()) {
        @if (myActive(); as pokemon) {
          @for (ab of pokemon.abilities; track ab.name) {
            @if (ab.activated && !pokemon.abilitiesUsedThisTurn.includes(ab.name)) {
              <button
                class="btn btn--ability"
                type="button"
                [disabled]="actionLocked()"
                [attr.aria-busy]="actionLocked()"
                (click)="useAbility(pokemon.instanceId, ab.name)">
                <span class="btn__icon" aria-hidden="true">★</span>
                <span class="btn__label">{{ ab.name }}</span>
              </button>
            }
          }
          <button
            class="btn btn--retreat"
            type="button"
            [disabled]="actionLocked()"
            [attr.aria-busy]="actionLocked()"
            (click)="retreat()">
            <span class="btn__icon" aria-hidden="true">↩</span>
            <span class="btn__label">{{ 'GAME.BOARD.RETREAT' | translate }}</span>
          </button>
        } @else if (hasActive()) {
          <div class="hint">{{ 'GAME.BOARD.TAP_ACTIVE_HINT' | translate }}</div>
        }
      }
    </div>

    <!-- Contextual overlays: appear centered over the stage -->
    @if (currentState() === 'SETUP' && !ceremonyActive()) {
      <div class="overlay overlay--setup" role="status" aria-live="polite">
        <div class="card-panel">
          <div class="counter">{{ 'GAME.BOARD.ACTIVE' | translate }}: {{ hasActive() ? '✓' : '–' }} · {{ 'GAME.BOARD.BENCH' | translate }}: {{ benchCount() }}/5</div>
          @if (confirmed()) {
            <p>{{ 'GAME.BOARD.SETUP_READY' | translate }}</p>
          } @else if (!hasActive()) {
            <p>{{ 'GAME.BOARD.SETUP_CHOOSE_ACTIVE' | translate }}</p>
          } @else {
            <p>{{ 'GAME.BOARD.SETUP_CHOOSE_BENCH' | translate }}</p>
            <button
              class="btn-primary"
              [disabled]="actionLocked()"
              [attr.aria-busy]="actionLocked()"
              (click)="confirmSetup()">
              {{ 'GAME.BOARD.SETUP_CONFIRM' | translate }}
            </button>
          }
        </div>
      </div>
    }

    @if (amIAwaitingReplacement()) {
      <div class="overlay overlay--replace" role="alert" aria-live="assertive">
        <div class="card-panel">
          <p class="hl">{{ 'GAME.BOARD.KO_ACTIVE' | translate }}</p>
          <p>{{ 'GAME.BOARD.CHOOSE_REPLACEMENT' | translate }}</p>
        </div>
      </div>
    } @else if (awaitingReplacement()) {
      <div class="overlay overlay--wait" role="status" aria-live="polite">
        <div class="card-panel"><p>{{ 'GAME.BOARD.WAITING_REPLACEMENT' | translate }}</p></div>
      </div>
    }

    @if (currentState() === 'AWAIT_FIRST_PLAYER_CHOICE' && !ceremonyActive()) {
      @if (iAmCoinFlipWinner()) {
        <div class="overlay overlay--choice" role="dialog" aria-modal="true">
          <div class="card-panel">
            <p class="hl">{{ 'GAME.BOARD.COIN_FLIP_WIN' | translate }}</p>
            <div class="row">
              <button class="btn-primary" [disabled]="actionLocked()" (click)="chooseFirst(true)">{{ 'GAME.BOARD.GO_FIRST' | translate }}</button>
              <button class="btn-primary" [disabled]="actionLocked()" (click)="chooseFirst(false)">{{ 'GAME.BOARD.GO_SECOND' | translate }}</button>
            </div>
          </div>
        </div>
      } @else {
        <div class="overlay overlay--wait" role="status" aria-live="polite">
          <div class="card-panel"><p>{{ 'GAME.BOARD.WAITING_COIN_FLIP' | translate }}</p></div>
        </div>
      }
    }

    @if (!isMyTurn() && !awaitingReplacement() && !amIAwaitingPrize() && currentState() !== 'SETUP' && currentState() !== 'AWAIT_FIRST_PLAYER_CHOICE' && !gameFinished() && !ceremonyActive()) {
      <div class="opp-turn-pill">{{ 'GAME.BOARD.OPPONENT_TURN_WAIT' | translate }}</div>
    }

    @if (showRetreatDialog() && myActive() && myBench()) {
      <app-retreat-dialog
        [active]="myActive()!"
        [bench]="myBench()!"
        [energySummaries]="activeEnergySummaries()"
        (confirmed)="onRetreatConfirmed($event)"
        (cancelled)="onRetreatCancelled()"
      />
    }
  `,
  styles: [`
    :host { display: block; }

    /* Frente C — busy state visual feedback while an action is in-flight. */
    button[aria-busy='true'],
    button[disabled][aria-busy='true'] {
      cursor: wait !important;
      opacity: .55;
    }

    .rail {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: .5rem;
      padding-top: 7rem;
    }

    /* ── Hexagonal END TURN ────────────────────────────────────────── */
    .end-turn-fixed {
      position: fixed;
      top: calc(50% - 7.5rem);
      right: 1.05rem;
      z-index: var(--z-overlays);
      width: 112px;
      height: 96px;
      display: grid;
      place-items: center;
      pointer-events: auto;
    }

    .btn-hex {
      width: 112px; height: 96px;
      background: linear-gradient(180deg, #ffffff 0%, #d1d5db 100%);
      color: #111827;
      font-weight: 600;
      font-size: 1rem;
      letter-spacing: .08em;
      border: 3px solid #ffffff;
      clip-path: polygon(25% 0, 75% 0, 100% 50%, 75% 100%, 25% 100%, 0 50%);
      cursor: pointer;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      gap: 2px;
      box-shadow: 0 0 18px rgba(255, 255, 255, .45), 0 4px 14px rgba(0, 0, 0, .5);
      transition: transform .12s, filter .12s;
    }
    .btn-hex:hover { transform: scale(1.06); filter: brightness(1.08); }
    .btn-hex:active { transform: scale(.98); }
    .btn-hex .line1, .btn-hex .line2 { line-height: 1; }
    .btn-hex .line1 { font-size: .85rem; }
    .btn-hex .line2 { font-size: 1.1rem; }

    @media (max-width: 900px) {
      .end-turn-fixed {
        top: auto;
        right: .75rem;
        bottom: 11rem;
        transform: scale(.9);
        transform-origin: right bottom;
      }

      .rail {
        padding-top: 0;
        padding-bottom: 6.5rem;
      }
    }

    @media (max-width: 820px) {
      .end-turn-fixed {
        right: .65rem;
        bottom: calc(var(--hand-zone-h, 124px) + 1.6rem);
        transform: scale(.78);
      }

      .rail {
        align-items: flex-end;
        padding-bottom: 0;
        gap: .38rem;
      }

      .btn {
        min-width: 140px;
        min-height: 42px;
        padding: .52rem .72rem;
        font-size: .72rem;
      }

      .hint {
        max-width: 150px;
        padding: .45rem .6rem;
        font-size: .66rem;
      }
    }

    /* ── Secondary action buttons ─────────────────────────────────── */
    .btn {
      position: relative;
      display: flex;
      align-items: center;
      gap: .55rem;
      min-width: 180px;
      min-height: 44px;
      padding: .62rem .9rem;
      border: 1px solid rgba(251, 191, 36, .54);
      border-radius: 7px;
      background: rgba(15, 23, 42, .9);
      color: #f8fafc;
      font-weight: 500;
      font-size: .84rem;
      letter-spacing: .02em;
      cursor: pointer;
      backdrop-filter: blur(6px);
      box-shadow: 0 6px 16px rgba(0, 0, 0, .42), inset 0 1px 0 rgba(255, 255, 255, .07);
      transition: transform .12s ease, background .12s ease, border-color .12s ease, box-shadow .12s ease;
      text-shadow: 0 1px 2px rgba(0, 0, 0, .6);
    }
    .btn:hover:not(:disabled) {
      transform: translateX(-3px);
      background: rgba(251, 191, 36, .14);
      border-color: rgba(251, 191, 36, .9);
      box-shadow: 0 7px 18px rgba(0, 0, 0, .46), 0 0 12px rgba(251,191,36,.18);
    }
    .btn:active:not(:disabled) { transform: translateX(-1px) scale(.99); filter: brightness(.95); }
    .btn:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
    .btn:disabled { opacity: .45; cursor: not-allowed; filter: grayscale(.4); box-shadow: none; }

    .btn__icon  { font-size: 1.05rem; line-height: 1; flex: 0 0 auto; }
    .btn__label { flex: 1 1 auto; text-align: left; }
    .btn__dmg {
      flex: 0 0 auto;
      min-width: 2.25rem;
      padding: .15rem .45rem;
      background: rgba(0, 0, 0, .35);
      border: 1px solid rgba(255, 255, 255, .25);
      border-radius: 6px;
      font-size: .8rem;
      text-align: center;
    }

    .btn--ability {
      border-color: rgba(251, 191, 36, .58);
    }
    .btn--retreat {
      border-color: rgba(251, 191, 36, .58);
    }

    .hint {
      max-width: 200px;
      padding: .5rem .75rem;
      background: rgba(0, 0, 0, .55);
      border: 1px dashed rgba(255, 255, 255, .25);
      border-radius: 8px;
      color: #cbd5e1;
      font-size: .75rem;
      font-style: italic;
      text-align: right;
      backdrop-filter: blur(4px);
    }

    /* ── Centered overlays ────────────────────────────────────────── */
    .overlay {
      position: fixed;
      top: 50%; left: 50%;
      transform: translate(-50%, -50%);
      z-index: var(--z-overlays);
      pointer-events: auto;
    }
    .overlay--choice {
      inset: 0;
      display: grid;
      place-items: center;
      transform: none;
      background: rgba(3, 7, 18, .58);
      backdrop-filter: blur(3px);
      -webkit-backdrop-filter: blur(3px);
    }
    .overlay--choice .card-panel {
      position: relative;
      z-index: 1;
      margin: 1rem;
    }
    /* El mensaje de preparación se ancla por su borde inferior antes del
       inicio de la zona Active. Así queda arriba de ambas cartas, nunca encima. */
    .overlay--setup {
      top: calc(29% - .75rem);
      transform: translate(-50%, -100%);
    }
    .card-panel {
      min-width: min(22rem, calc(100vw - 2rem));
      background: var(--bg-card, #0f0f1a);
      border: 1px solid var(--border, rgba(201,162,39,.2));
      border-radius: var(--game-modal-radius, 16px);
      padding: 1.1rem 1.35rem;
      color: var(--text-primary);
      font-family: var(--font-family-base);
      box-shadow:
        0 0 0 1px rgba(201,162,39,.05),
        0 24px 60px rgba(0,0,0,.62),
        0 0 30px rgba(201,162,39,.04),
        inset 0 1px 0 rgba(201,162,39,.1);
      text-align: center;
      max-width: 420px;
      animation: contextual-panel-in var(--game-modal-duration, 180ms) ease-out both;
    }
    .card-panel .hl {
      color: var(--gold-light);
      font-family: var(--font-family-base);
      font-weight: 500;
      letter-spacing: .05em;
      margin: 0 0 .5rem;
    }
    .card-panel .counter {
      color: var(--gold-dim);
      font-family: var(--font-family-base);
      font-size: .72rem;
      font-weight: 400;
      letter-spacing: .08em;
      margin-bottom: .5rem;
    }
    .card-panel p { margin: .25rem 0; }
    .card-panel .row { display: flex; gap: .75rem; justify-content: center; margin-top: .75rem; }

    .btn-primary {
      position: relative;
      overflow: hidden;
      min-height: 44px;
      padding: .65rem 1rem;
      background: linear-gradient(135deg, #b8891f 0%, #c9a227 40%, #e8c547 70%, #c9a227 100%);
      background-size: 200% auto;
      color: #0a0a0f;
      border: 0;
      border-radius: 12px;
      font-family: var(--font-family-base);
      font-weight: 500;
      font-size: .72rem;
      letter-spacing: .1em;
      line-height: 1.1;
      text-transform: uppercase;
      cursor: pointer;
      margin-top: .5rem;
      box-shadow: 0 4px 20px rgba(201,162,39,.3), inset 0 1px 0 rgba(255,255,255,.1);
      transition: transform 250ms ease, background-position 250ms ease, box-shadow 250ms ease;
    }
    .btn-primary:hover {
      background-position: right center;
      box-shadow: 0 6px 28px rgba(201,162,39,.45), inset 0 1px 0 rgba(255,255,255,.15);
      transform: translateY(-1px);
    }
    .btn-primary::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(90deg, transparent, rgba(255,255,255,.15), transparent);
      transform: translateX(-100%);
      transition: transform 500ms ease;
      pointer-events: none;
    }
    .btn-primary:hover::after { transform: translateX(100%); }
    .btn-primary:focus-visible {
      outline: 3px solid rgba(251,191,36,.42);
      outline-offset: 2px;
    }

    @keyframes contextual-panel-in {
      from { opacity: 0; transform: translateY(.5rem) scale(.98); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }

    .opp-turn-pill {
      position: fixed;
      top: 1rem; left: 50%;
      transform: translateX(-50%);
      background: rgba(201, 162, 39, .08);
      border: 1px solid rgba(201, 162, 39, .2);
      color: var(--text-secondary);
      padding: .5rem .9rem;
      border-radius: 8px;
      font-family: var(--font-family-base);
      font-size: .68rem;
      font-weight: 400;
      letter-spacing: .08em;
      text-transform: uppercase;
      box-shadow: 0 12px 28px rgba(0,0,0,.5);
      backdrop-filter: blur(10px);
      z-index: var(--z-overlays);
    }

    @media (max-width: 640px) {
      .end-turn-fixed {
        top: auto;
        left: 50%;
        right: auto;
        bottom: calc(var(--hand-zone-h, 112px) + max(.45rem, env(safe-area-inset-bottom)));
        width: min(11.5rem, 42vw);
        height: 46px;
        transform: translateX(-50%);
        transform-origin: center bottom;
        z-index: calc(var(--z-overlays, 30) + 3);
      }

      .rail {
        position: fixed;
        left: .5rem;
        right: .5rem;
        bottom: calc(var(--hand-zone-h, 112px) + 3.55rem + max(.45rem, env(safe-area-inset-bottom)));
        z-index: calc(var(--z-overlays, 30) + 2);
        display: flex;
        flex-direction: row;
        align-items: stretch;
        justify-content: center;
        gap: .38rem;
        min-height: 0;
        max-width: calc(100vw - 1rem);
        padding: .32rem;
        overflow-x: auto;
        overscroll-behavior-x: contain;
        scrollbar-width: none;
        border: 1px solid rgba(255, 255, 255, .11);
        border-radius: 12px;
        background: rgba(4, 8, 18, .76);
        box-shadow: 0 12px 28px rgba(0, 0, 0, .46);
        backdrop-filter: blur(10px) saturate(1.08);
        -webkit-backdrop-filter: blur(10px) saturate(1.08);
        pointer-events: auto;
      }

      .rail::-webkit-scrollbar {
        display: none;
      }

      .btn-hex {
        width: 100%;
        height: 46px;
        min-height: 46px;
        clip-path: none;
        border-width: 1px;
        border-radius: 12px;
        gap: 0;
        font-size: .78rem;
        letter-spacing: .05em;
        box-shadow:
          0 10px 24px rgba(0, 0, 0, .48),
          0 0 0 1px rgba(255,255,255,.24) inset;
      }

      .btn-hex:hover {
        transform: none;
      }

      .btn-hex .line1 {
        font-size: .62rem;
      }

      .btn-hex .line2 {
        font-size: .82rem;
      }

      .btn {
        flex: 0 0 auto;
        min-width: 8.2rem;
        min-height: 44px;
        padding: .5rem .62rem;
        border-radius: 10px;
        font-size: .68rem;
        white-space: nowrap;
      }

      .btn:hover:not(:disabled) {
        transform: none;
      }

      .btn__icon {
        font-size: .86rem;
      }

      .hint {
        max-width: none;
        min-height: 44px;
        padding: .52rem .68rem;
        font-size: .62rem;
        text-align: center;
      }

      .overlay {
        top: auto;
        left: .5rem;
        right: .5rem;
        bottom: calc(var(--hand-zone-h, 112px) + 6.8rem + max(.45rem, env(safe-area-inset-bottom)));
        width: auto;
        transform: none;
      }

      .overlay--setup {
        top: calc(29% - .5rem);
        right: auto;
        bottom: auto;
        left: 50%;
        width: min(24rem, calc(100vw - 1rem));
        transform: translate(-50%, -100%);
      }

      .card-panel {
        min-width: 0;
        width: 100%;
        max-width: none;
        max-height: min(36dvh, 18rem);
        overflow: auto;
        padding: .78rem .85rem;
        border-radius: 12px;
      }

      .card-panel .row {
        flex-direction: column;
        gap: .5rem;
      }

      .btn-primary {
        width: 100%;
      }

      .opp-turn-pill {
        top: max(.65rem, env(safe-area-inset-top));
        max-width: calc(100vw - 6.2rem);
        min-height: 36px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: .42rem .62rem;
        font-size: .58rem;
        text-align: center;
        white-space: normal;
      }
    }

    @media (max-width: 430px) {
      .end-turn-fixed {
        width: min(10.2rem, 44vw);
      }

      .btn {
        min-width: 7.35rem;
        min-height: 42px;
        padding-inline: .45rem;
        font-size: .58rem;
      }

      .btn__label {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .card-panel {
        animation-duration: 1ms;
      }
      .btn-primary {
        transition: none;
      }
    }

  `],
  host: { class: 'block' },
})
export class ActionButtonsComponent {
  readonly currentState = input.required<string>();
  readonly isMyTurn = input.required<boolean>();
  readonly firstTurnAttackBlocked = input<boolean>(false);
  readonly awaitingReplacement = input<boolean>(false);
  readonly amIAwaitingReplacement = input<boolean>(false);
  readonly amIAwaitingPrize = input<boolean>(false);
  readonly hasActive = input<boolean>(false);
  readonly benchCount = input<number>(0);
  readonly confirmed = input<boolean>(false);
  readonly iAmCoinFlipWinner = input<boolean>(false);
  readonly myActive = input<InPlayPokemonDTO | null>(null);
  readonly myBench = input<InPlayPokemonDTO[] | null>(null);
  readonly activeEnergySummaries = input<AttachedEnergySummary[]>([]);
  readonly gameFinished = input<boolean>(false);
  /** Frente C — when true, an action is in flight and controls are locked. */
  readonly actionLocked = input<boolean>(false);
  /** True while a pre-game ceremony overlay (coin flip, mulligan, match start) is active.
   *  Suppresses contextual panels that react to STATE_SYNC independently of the sequencer. */
  readonly ceremonyActive = input<boolean>(false);

  readonly actionEmitted = output<GameAction>();

  readonly showRetreatDialog = signal(false);

  readonly canShowEndTurn = computed<boolean>(() => {
    return this.isMyTurn() && (this.currentState() === 'MAIN_PHASE' || this.currentState() === 'ATTACK_PHASE');
  });

  readonly canShowSecondaryActions = computed<boolean>(() => {
    return this.isMyTurn() && (this.currentState() === 'MAIN_PHASE' || this.currentState() === 'ATTACK_PHASE');
  });

  confirmSetup(): void {
    this.actionEmitted.emit({ type: ActionType.CONFIRM_SETUP });
  }

  endTurn(): void {
    this.actionEmitted.emit({ type: ActionType.END_TURN });
  }

  retreat(): void {
    this.showRetreatDialog.set(true);
  }

  onRetreatConfirmed(result: { targetPokemonId: string; energyIndices: number[] }): void {
    this.showRetreatDialog.set(false);
    this.actionEmitted.emit({
      type: ActionType.RETREAT,
      targetPokemonId: result.targetPokemonId,
      extra: { energyIndices: result.energyIndices },
    });
  }

  onRetreatCancelled(): void {
    this.showRetreatDialog.set(false);
  }

  takePrize(): void {
    this.actionEmitted.emit({ type: ActionType.TAKE_PRIZE });
  }

  chooseFirst(goesFirst: boolean): void {
    this.actionEmitted.emit({ type: ActionType.CHOOSE_FIRST_PLAYER, extra: { goesFirst } });
  }

  useAbility(instanceId: string, abilityName: string): void {
    this.actionEmitted.emit({
      type: ActionType.USE_ABILITY,
      targetPokemonId: instanceId,
      attackName: abilityName,
    });
  }

}
