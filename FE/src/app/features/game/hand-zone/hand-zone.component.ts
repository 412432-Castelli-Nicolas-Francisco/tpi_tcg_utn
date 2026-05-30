import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { CdkDropList, CdkDrag, CdkDragDrop } from '@angular/cdk/drag-drop';
import { Card } from '../../../shared/models/card.models';
import { ActionType, GameAction } from '../game-board/game.models';
import { GameService } from '../game-board/game.service';

function resolveActionType(card: Card): ActionType | null {
  if (card.supertype === 'Energy') return ActionType.ATTACH_ENERGY;
  if (card.supertype === 'Trainer') {
    const sub = card.subtypes ?? [];
    if (sub.includes('Item') || sub.includes('ACE SPEC')) return ActionType.PLAY_ITEM;
    if (sub.includes('Supporter')) return ActionType.PLAY_SUPPORTER;
    if (sub.includes('Stadium')) return ActionType.PLAY_STADIUM;
    if (sub.includes('Pokémon Tool')) return ActionType.PLAY_TOOL;
    return ActionType.PLAY_ITEM;
  }
  if (card.supertype === 'Pokémon') {
    const sub = card.subtypes ?? [];
    const evolvesFrom = card.evolvesFrom;
    return evolvesFrom ? ActionType.EVOLVE_POKEMON : ActionType.PLAY_BASIC_POKEMON;
  }
  return null;
}

@Component({
  selector: 'app-hand-zone',
  standalone: true,
  imports: [CdkDropList, CdkDrag],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hand-zone.component.html',
  styleUrl: './hand-zone.component.css',
  host: { class: 'block' },
})
export class HandZoneComponent {
  readonly hand = input<Card[]>([]);
  readonly connectedLists = input<string[]>([]);
  readonly gameId = input.required<number>();
  readonly playable = input<boolean>(false);
  readonly highlightMode = input<'BASIC_POKEMON' | 'NONE'>('NONE');

  readonly actionEmitted = output<GameAction>();
  readonly cardClicked = output<Card>();

  private readonly gameService = inject(GameService);

  isCardHighlighted(card: Card): boolean {
    if (this.highlightMode() !== 'BASIC_POKEMON') return false;
    const subs = card.subtypes ?? [];
    return card.supertype === 'Pokémon'
      && subs.includes('Basic')
      && !subs.includes('Restored');
  }

  onDrop(event: CdkDragDrop<Card[]>): void {
    if (event.previousContainer === event.container) return;
    const card = event.item.data as Card;
    const actionType = resolveActionType(card);
    if (actionType === null) return;

    const destId: string = event.container.id;
    const action: GameAction = {
      type: actionType,
      cardId: card.id,
      extra: { destinationListId: destId },
    };
    this.actionEmitted.emit(action);
  }
}
