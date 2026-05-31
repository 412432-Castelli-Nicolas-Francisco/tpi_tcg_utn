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

function extractInstanceIdFromDropListId(listId: string): string | null {
  if (listId === 'active-drop') return null;
  if (listId.startsWith('my-bench-')) {
    const suffix = listId.slice('my-bench-'.length);
    return suffix.length > 2 ? suffix : null;
  }
  if (listId.startsWith('active-')) {
    const suffix = listId.slice('active-'.length);
    return suffix || null;
  }
  return null;
}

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
      @for (card of hand(); track card.id; let i = $index) {
        <div
          cdkDrag
          [cdkDragData]="card"
          class="hand-card"
          [class.playable]="playable()"
          [class.card-highlight]="isCardHighlighted(card)"
          [attr.data-tooltip]="handTooltip(card)"
          [attr.aria-label]="handTooltip(card)"
          [style.--hand-enter-delay.ms]="i * 70"
          (click)="cardClicked.emit(card)"
          (contextmenu)="onContextMenu($event, card)"
        >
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
    :host { display: block; }
    .hand-zone {
      display: flex;
      justify-content: center;
      align-items: flex-end;
      height: var(--hand-zone-h, 130px);
      background: transparent;
    }
    .hand-card {
      cursor: pointer;
      border-radius: 6px;
      transition: transform 200ms ease-out, filter 0.15s;
      transform-origin: center bottom;
      margin: 0 -10px;
      transform: translateY(calc(var(--hand-card-w, 122px) * .91));
      filter: drop-shadow(0 3px 5px rgba(0,0,0,.55));
      animation: hand-card-enter 260ms cubic-bezier(.2,.78,.22,1) backwards;
      animation-delay: var(--hand-enter-delay, 0ms);
    }
    .hand-card::after {
      content: attr(data-tooltip);
      position: absolute;
      left: 50%;
      bottom: calc(100% + 10px);
      width: max-content;
      max-width: 240px;
      transform: translate(-50%, 8px);
      padding: 7px 9px;
      border: 1px solid rgba(251, 191, 36, .65);
      border-radius: 6px;
      background: rgba(8, 13, 28, .96);
      color: #f8fafc;
      font-size: .68rem;
      font-weight: 700;
      line-height: 1.25;
      text-align: center;
      box-shadow: 0 10px 24px rgba(0,0,0,.55), 0 0 12px rgba(251,191,36,.18);
      opacity: 0;
      pointer-events: none;
      transition: opacity .14s ease, transform .14s ease;
      white-space: normal;
      z-index: 30;
    }
    .hand-card:hover::after,
    .hand-card:focus-visible::after {
      opacity: 1;
      transform: translate(-50%, 0);
    }
    .hand-card:not(.cdk-drag-preview):not(.cdk-drag-placeholder).playable:hover {
      transform: translateY(0);
      z-index: 10;
      filter: drop-shadow(0 10px 14px rgba(0,0,0,.65)) brightness(1.06);
    }
    .hand-card:not(.cdk-drag-preview):not(.cdk-drag-placeholder):not(.playable):hover {
      transform: translateY(0);
      z-index: 10;
      filter: drop-shadow(0 6px 8px rgba(0,0,0,.5));
    }
    .hand-card.cdk-drag-preview,
    .hand-card.cdk-drag-placeholder { transform: none !important; margin: 0; }
    .hand-card.card-highlight {
      filter: drop-shadow(0 0 6px rgba(251,191,36,.9)) drop-shadow(0 3px 5px rgba(0,0,0,.55));
    }
    @keyframes hand-card-enter {
      from {
        opacity: 0;
        transform: translateY(calc(var(--hand-card-w, 122px) * .72)) scale(.92);
      }
      to {
        opacity: 1;
        transform: translateY(calc(var(--hand-card-w, 122px) * .91)) scale(1);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .hand-card {
        animation-duration: 1ms;
        animation-delay: 0ms;
      }
    }
    .card-img {
      width: var(--hand-card-w, 122px);
      height: auto;
      display: block;
      border-radius: 6px;
      box-shadow: 0 2px 8px rgba(0,0,0,.6);
    }
    .drag-placeholder {
      display: none;
    }
    .cdk-drag-placeholder .drag-placeholder {
      display: block;
      width: var(--hand-card-w, 122px);
      height: calc(var(--hand-card-w, 122px) * 1.4);
      background: rgba(30, 41, 59, .6);
      border: 2px dashed #4b5563;
      border-radius: 6px;
    }
    .empty-label { color: #6b7280; font-size: 0.8rem; align-self: center; padding-bottom: 1rem; }
  `],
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
  readonly zoomRequested = output<string>();

  onContextMenu(event: MouseEvent, card: Card): void {
    event.preventDefault();
    event.stopPropagation();
    this.zoomRequested.emit(card.id);
  }

  private readonly gameService = inject(GameService);

  isCardHighlighted(card: Card): boolean {
    if (this.highlightMode() !== 'BASIC_POKEMON') return false;
    const subs = card.subtypes ?? [];
    return card.supertype === 'Pokémon'
      && subs.includes('Basic')
      && !subs.includes('Restored');
  }

  handTooltip(card: Card): string {
    const name = card.name;
    if (!this.playable()) {
      return `${name} · No se puede jugar ahora`;
    }
    if (this.highlightMode() === 'BASIC_POKEMON' && this.isCardHighlighted(card)) {
      return `${name} · Colocar Pokemon basico`;
    }

    switch (resolveActionType(card)) {
      case ActionType.ATTACH_ENERGY:
        return `${name} · Unir energia a un Pokemon`;
      case ActionType.PLAY_BASIC_POKEMON:
        return `${name} · Jugar Pokemon basico`;
      case ActionType.EVOLVE_POKEMON:
        return `${name} · Evolucionar un Pokemon`;
      case ActionType.PLAY_ITEM:
        return `${name} · Jugar Item`;
      case ActionType.PLAY_SUPPORTER:
        return `${name} · Jugar Supporter`;
      case ActionType.PLAY_STADIUM:
        return `${name} · Jugar Stadium`;
      case ActionType.PLAY_TOOL:
        return `${name} · Unir herramienta a un Pokemon`;
      default:
        return `${name} · Ver detalle`;
    }
  }

  onDrop(event: CdkDragDrop<Card[]>): void {
    if (event.previousContainer === event.container) return;
    const card = event.item.data as Card;
    const actionType = resolveActionType(card);
    if (actionType === null) return;

    const destId: string = event.container.id;
    const targetPokemonId = extractInstanceIdFromDropListId(destId);
    const action: GameAction = {
      type: actionType,
      cardId: card.id,
      ...(targetPokemonId ? { targetPokemonId } : {}),
    };
    this.actionEmitted.emit(action);
  }
}
