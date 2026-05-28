import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { ActionType, GameAction, InPlayPokemonDTO } from '../../models/game.models';

@Component({
  selector: 'app-action-buttons',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="action-buttons">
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
      @if (awaitingReplacement() && isMyTurn()) {
        <p class="info-text">Choose a Pokémon from your bench to replace the active.</p>
      }
      @if (!isMyTurn()) {
        <p class="info-text">Opponent's turn...</p>
      }
    </div>
  `,
  host: { class: 'block' },
})
export class ActionButtonsComponent {
  readonly currentState = input.required<string>();
  readonly isMyTurn = input.required<boolean>();
  readonly firstTurnAttackBlocked = input<boolean>(false);
  readonly awaitingReplacement = input<boolean>(false);
  readonly selectedPokemon = input<InPlayPokemonDTO | null>(null);

  readonly actionEmitted = output<GameAction>();

  endTurn(): void {
    this.actionEmitted.emit({ type: ActionType.END_TURN });
  }

  retreat(): void {
    this.actionEmitted.emit({ type: ActionType.RETREAT });
  }

  declareAttack(attackName: string): void {
    this.actionEmitted.emit({ type: ActionType.DECLARE_ATTACK, attackName });
  }
}
