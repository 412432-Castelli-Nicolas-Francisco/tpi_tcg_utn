import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  signal,
} from '@angular/core';
import { ActionType, GameAction, InPlayPokemonDTO } from '../game-board/game.models';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { RetreatDialogComponent } from '../components/retreat-dialog/retreat-dialog.component';

@Component({
  selector: 'app-action-buttons',
  standalone: true,
  imports: [RetreatDialogComponent, ConfirmModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="action-buttons">
      @if (currentState() === 'SETUP') {
        <p class="setup-counter">Active: {{ hasActive() ? '✓' : '–' }} · Bench: {{ benchCount() }}/5</p>
        @if (confirmed()) {
          <p class="info-text">Setup ready — waiting for the opponent…</p>
        } @else if (!hasActive()) {
          <p class="info-text">Setup: tap a Basic Pokémon in your hand to set your Active.</p>
        } @else {
          <p class="info-text">Tap more Basics to add to your Bench (optional), then confirm.</p>
          <button class="btn-end-turn" (click)="confirmSetup()">Confirm Setup</button>
        }
      }
      @if (isMyTurn() && currentState() === 'MAIN_PHASE') {
        @if (selectedPokemon(); as pokemon) {
          @for (attack of pokemon.attacks; track attack.name) {
            @if (currentState() !== 'ATTACK_PHASE' || !firstTurnAttackBlocked()) {
              <button
                class="btn-attack"
                (click)="declareAttack(attack.name)"
              >
                {{ attack.name }} ({{ attack.baseDamage }})
              </button>
            }
          }
          @for (ab of (pokemon.abilities ?? []); track ab.name) {
            @if (ab.activated && !(pokemon.abilitiesUsedThisTurn ?? []).includes(ab.name)) {
              <button class="btn-ability" (click)="useAbility(pokemon.instanceId, ab.name)">
                ★ {{ ab.name }}
              </button>
            }
          }
          <button class="btn-retreat" (click)="retreat()">Retreat</button>
        }
        <button class="btn-end-turn" (click)="endTurn()">End Turn</button>
      }
      @if (isMyTurn() && currentState() === 'ATTACK_PHASE' && !firstTurnAttackBlocked()) {
        @if (selectedPokemon(); as pokemon) {
          @for (attack of pokemon.attacks; track attack.name) {
            <button
              class="btn-attack"
              (click)="declareAttack(attack.name)"
            >
              {{ attack.name }} ({{ attack.baseDamage }})
            </button>
          }
        }
      }
      @if (amIAwaitingPrize()) {
        <div class="prize-prompt">
          <p class="info-text text-amber-400 font-semibold">You knocked out an opponent's Pokémon! Take your prize card.</p>
          <button class="btn-end-turn" (click)="takePrize()">Take Prize</button>
        </div>
      }
      @if (amIAwaitingReplacement()) {
        <p class="info-text text-yellow-400 font-semibold">Your Active Pokémon was knocked out. Choose one from your bench.</p>
      } @else if (awaitingReplacement()) {
        <p class="info-text text-gray-400 italic">Waiting for opponent to choose a replacement...</p>
      }
      @if (currentState() === 'AWAIT_FIRST_PLAYER_CHOICE') {
        @if (iAmCoinFlipWinner()) {
          <div class="choice-prompt">
            <p class="info-text text-yellow-300 font-semibold">You won the coin flip! Choose who goes first:</p>
            <button class="btn-end-turn" (click)="chooseFirst(true)">Go First</button>
            <button class="btn-end-turn" (click)="chooseFirst(false)">Go Second</button>
          </div>
        } @else {
          <p class="info-text">Waiting for opponent to decide who goes first...</p>
        }
      }
      @if (!isMyTurn() && !awaitingReplacement() && !amIAwaitingPrize() && currentState() !== 'SETUP' && currentState() !== 'AWAIT_FIRST_PLAYER_CHOICE') {
        <p class="info-text">Opponent's turn...</p>
      }
      @if (!gameFinished()) {
        <button class="btn-concede" (click)="requestConcede()">Rendirse</button>
      }
    </div>

    @if (showConcedeModal()) {
      <app-confirm-modal
        title="¿Rendirse?"
        message="Tu rival gana automáticamente. Esta acción no se puede deshacer."
        confirmLabel="Rendirme"
        cancelLabel="Cancelar"
        (confirmed)="confirmConcede()"
        (cancelled)="showConcedeModal.set(false)"
      />
    }

    @if (showRetreatDialog() && myActive() && myBench()) {
      <app-retreat-dialog
        [active]="myActive()!"
        [bench]="myBench()!"
        (confirmed)="onRetreatConfirmed($event)"
        (cancelled)="onRetreatCancelled()"
      />
    }
  `,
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
  readonly gameFinished = input<boolean>(false);

  readonly actionEmitted = output<GameAction>();

  readonly showRetreatDialog = signal(false);
  readonly showConcedeModal = signal(false);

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

  requestConcede(): void {
    this.showConcedeModal.set(true);
  }

  confirmConcede(): void {
    this.showConcedeModal.set(false);
    this.actionEmitted.emit({ type: ActionType.CONCEDE });
  }
}
