import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { ActionType, GameAction, InPlayPokemonDTO } from '../game-board/game.models';

@Component({
  selector: 'app-action-buttons',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './action-buttons.component.html',
  styleUrl: './action-buttons.component.css',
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
