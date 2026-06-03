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
  standalone: true,
  imports: [TranslatePipe, RetreatDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Fixed primary CTA: it appears only on my turn but never changes position. -->
    @if (canShowEndTurn()) {
      <div class="end-turn-fixed">
        <button class="btn-hex" type="button" (click)="endTurn()">
          <span class="line1">{{ 'GAME.BOARD.END_TURN_LINE1' | translate }}</span><span class="line2">{{ 'GAME.BOARD.END_TURN_LINE2' | translate }}</span>
        <button
          class="btn-hex"
          type="button"
          [disabled]="actionLocked()"
          [attr.aria-busy]="actionLocked()"
          (click)="endTurn()">
          <span class="line1">END</span><span class="line2">TURN</span>
        </button>
      </div>
    }

    <div class="rail">
      <!-- Secondary actions: visible during my own main / attack phase. -->
      @if (canShowSecondaryActions()) {
        @if (selectedPokemon(); as pokemon) {
          @for (attack of pokemon.attacks; track attack.name) {
            <button
              class="btn btn--attack"
              type="button"
              [disabled]="firstTurnAttackBlocked()"
              [attr.aria-disabled]="firstTurnAttackBlocked()"
              [title]="firstTurnAttackBlocked() ? ('GAME.BOARD.FIRST_TURN_NO_ATTACK' | translate) : attack.name"
              [disabled]="firstTurnAttackBlocked() || actionLocked()"
              [attr.aria-disabled]="firstTurnAttackBlocked() || actionLocked()"
              [attr.aria-busy]="actionLocked()"
              [title]="firstTurnAttackBlocked() ? 'Cannot attack on the first turn' : attack.name"
              (click)="declareAttack(attack.name)">
              <span class="btn__icon" aria-hidden="true">⚔</span>
              <span class="btn__label">{{ attack.name }}</span>
              <span class="btn__dmg">{{ attack.baseDamage }}</span>
            </button>
          }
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
    @if (currentState() === 'SETUP') {
      <div class="overlay overlay--setup">
        <div class="card-panel">
          <div class="counter">{{ 'GAME.BOARD.ACTIVE' | translate }}: {{ hasActive() ? '✓' : '–' }} · {{ 'GAME.BOARD.BENCH' | translate }}: {{ benchCount() }}/5</div>
          @if (confirmed()) {
            <p>{{ 'GAME.BOARD.SETUP_READY' | translate }}</p>
          } @else if (!hasActive()) {
            <p>{{ 'GAME.BOARD.SETUP_CHOOSE_ACTIVE' | translate }}</p>
          } @else {
            <p>{{ 'GAME.BOARD.SETUP_CHOOSE_BENCH' | translate }}</p>
            <button class="btn-primary" (click)="confirmSetup()">{{ 'GAME.BOARD.SETUP_CONFIRM' | translate }}</button>
            <p>Tap more Basics to add to your Bench, then confirm.</p>
            <button
              class="btn-primary"
              [disabled]="actionLocked()"
              [attr.aria-busy]="actionLocked()"
              (click)="confirmSetup()">Confirm Setup</button>
          }
        </div>
      </div>
    }

    @if (amIAwaitingReplacement()) {
      <div class="overlay overlay--replace">
        <div class="card-panel">
          <p class="hl">{{ 'GAME.BOARD.KO_ACTIVE' | translate }}</p>
          <p>{{ 'GAME.BOARD.CHOOSE_REPLACEMENT' | translate }}</p>
        </div>
      </div>
    } @else if (awaitingReplacement()) {
      <div class="overlay overlay--wait">
        <div class="card-panel"><p>{{ 'GAME.BOARD.WAITING_REPLACEMENT' | translate }}</p></div>
      </div>
    }

    @if (currentState() === 'AWAIT_FIRST_PLAYER_CHOICE') {
      @if (iAmCoinFlipWinner()) {
        <div class="overlay overlay--choice">
          <div class="card-panel">
            <p class="hl">{{ 'GAME.BOARD.COIN_FLIP_WIN' | translate }}</p>
            <div class="row">
              <button class="btn-primary" [disabled]="actionLocked()" (click)="chooseFirst(true)">{{ 'GAME.BOARD.GO_FIRST' | translate }}</button>
              <button class="btn-primary" [disabled]="actionLocked()" (click)="chooseFirst(false)">{{ 'GAME.BOARD.GO_SECOND' | translate }}</button>
            </div>
          </div>
        </div>
      } @else {
        <div class="overlay overlay--wait">
          <div class="card-panel"><p>{{ 'GAME.BOARD.WAITING_COIN_FLIP' | translate }}</p></div>
        </div>
      }
    }

    @if (!isMyTurn() && !awaitingReplacement() && !amIAwaitingPrize() && currentState() !== 'SETUP' && currentState() !== 'AWAIT_FIRST_PLAYER_CHOICE' && !gameFinished()) {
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
      font-weight: 900;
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
      font-weight: 800;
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

    .btn--attack  {
      background: linear-gradient(180deg, #b91c1c 0%, #5b0d0d 100%);
      border: 2px solid #fca5a5;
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
    .card-panel {
      background: linear-gradient(180deg, rgba(15,15,26,.96), rgba(10,10,15,.96));
      border: 2px solid var(--gold);
      border-radius: 12px;
      padding: 1rem 1.5rem;
      color: var(--text-primary);
      box-shadow: 0 8px 32px rgba(0,0,0,.6), 0 0 24px rgba(201,162,39,.2);
      text-align: center;
      max-width: 420px;
    }
    .card-panel .hl { color: var(--cta-yellow); font-weight: 700; margin: 0 0 .5rem; }
    .card-panel .counter { color: var(--gold-light); font-weight: 700; margin-bottom: .5rem; }
    .card-panel p { margin: .25rem 0; }
    .card-panel .row { display: flex; gap: .75rem; justify-content: center; margin-top: .75rem; }

    .btn-primary {
      min-height: 34px;
      padding: .48rem .9rem;
      background: rgba(15, 23, 42, .9);
      color: #fef3c7;
      border: 1px solid rgba(251, 191, 36, .62);
      border-radius: 7px;
      font-weight: 900;
      font-size: .78rem;
      line-height: 1.1;
      cursor: pointer;
      margin-top: .5rem;
      box-shadow: 0 5px 14px rgba(0,0,0,.38), inset 0 1px 0 rgba(255,255,255,.07);
    }
    .btn-primary:hover {
      background: rgba(251, 191, 36, .14);
      border-color: rgba(251, 191, 36, .9);
    }

    .opp-turn-pill {
      position: fixed;
      top: 1rem; left: 50%;
      transform: translateX(-50%);
      background: rgba(0,0,0,.75);
      border: 1px solid #6b7280;
      color: #d1d5db;
      padding: .4rem 1rem;
      border-radius: 999px;
      font-style: italic;
      font-size: .85rem;
      z-index: var(--z-overlays);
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
  readonly selectedPokemon = input<InPlayPokemonDTO | null>(null);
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

  declareAttack(attackName: string): void {
    this.actionEmitted.emit({ type: ActionType.DECLARE_ATTACK, attackName });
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
