import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { CdkDropList, CdkDrag, CdkDragDrop } from '@angular/cdk/drag-drop';
import { Card } from '../../../../shared/models/card.models';
import { ActionType, GameAction } from '../../models/game.models';
import { GameService } from '../../services/game.service';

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
  template: `
    <div
      cdkDropList
      id="hand-zone"
      [cdkDropListConnectedTo]="connectedLists()"
      [cdkDropListData]="hand()"
      (cdkDropListDropped)="onDrop($event)"
      class="hand-zone"
    >
      @for (card of hand(); track card.id) {
        <div cdkDrag [cdkDragData]="card" class="hand-card">
          <img
            [src]="card.imageSmallUrl"
            [alt]="card.name"
            class="card-img"
            loading="lazy"
            draggable="false"
          />
          <div cdkDragPlaceholder class="drag-placeholder"></div>
        </div>
      }
      @if (hand().length === 0) {
        <span class="empty-label">No cards in hand</span>
      }
    </div>
  `,
  styles: [`
    .hand-zone {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      padding: 0.5rem;
      min-height: 120px;
      background: #111827;
      border-radius: 0.5rem;
      border: 2px dashed #374151;
    }
    .hand-card { cursor: grab; border-radius: 0.25rem; }
    .hand-card:active { cursor: grabbing; }
    .card-img { width: 72px; height: auto; display: block; border-radius: 0.25rem; }
    .drag-placeholder {
      width: 72px;
      height: 100px;
      background: #1f2937;
      border: 2px dashed #4b5563;
      border-radius: 0.25rem;
    }
    .empty-label { color: #6b7280; font-size: 0.8rem; align-self: center; }
  `],
  host: { class: 'block' },
})
export class HandZoneComponent {
  readonly hand = input<Card[]>([]);
  readonly connectedLists = input<string[]>([]);
  readonly gameId = input.required<number>();

  readonly actionEmitted = output<GameAction>();

  private readonly gameService = inject(GameService);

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
