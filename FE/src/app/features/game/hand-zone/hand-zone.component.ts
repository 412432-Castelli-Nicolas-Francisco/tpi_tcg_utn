import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { CdkDropList, CdkDrag, CdkDragDrop, CdkDragPlaceholder, CdkDragPreview } from '@angular/cdk/drag-drop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Card, isPokemonSupertype } from '../../../shared/models/card.models';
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
    if (sub.includes('Pokemon Tool')) return ActionType.PLAY_TOOL;
    return ActionType.PLAY_ITEM;
  }
  if (isPokemonSupertype(card.supertype)) {
    const sub = card.subtypes ?? [];
    const evolvesFrom = card.evolvesFrom;
    return evolvesFrom ? ActionType.EVOLVE_POKEMON : ActionType.PLAY_BASIC_POKEMON;
  }
  return null;
}

type HandActionId = 'place-active' | 'place-bench' | 'play' | 'details';

interface HandActionButton {
  id: HandActionId;
  label: string;
}

interface HandHoverPreview {
  card: Card;
  left: number;
  top: number;
  width: number;
}

@Component({
  selector: 'app-hand-zone',
  standalone: true,
  imports: [TranslatePipe, CdkDropList, CdkDrag, CdkDragPlaceholder, CdkDragPreview],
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
          [attr.data-card-id]="card.id"
          class="hand-card"
          [class.playable]="playable()"
          [class.card-highlight]="isCardHighlighted(card)"
          [class.hand-card--selected]="selectedCardId() === card.id"
          [class.hand-card--from-prize]="prizeCardIds().has(card.id)"
          [class.hand-card--flight-landed]="flightLandedCardIds().has(card.id)"
          [attr.data-tooltip]="handTooltip(card)"
          [attr.aria-label]="handTooltip(card)"
          [style.--hand-enter-delay.ms]="0"
          [style.--fan-angle.deg]="fanAngles()[$index]"
          (click)="onCardPressed($event, card)"
          (mouseenter)="showHoverPreview($event, card)"
          (mousemove)="showHoverPreview($event, card)"
          (mouseleave)="hideHoverPreview(card)"
          (contextmenu)="onContextMenu($event, card)"
          (cdkDragStarted)="onDragStarted(card)"
          (cdkDragEnded)="onDragEnded()"
        >
          <img
            [src]="card.imageSmallUrl"
            [alt]="card.name"
            class="card-img"
            loading="lazy"
            draggable="false"
          />
          @if (selectedCardId() === card.id) {
            <div class="hand-actions" (click)="$event.stopPropagation()">
              @for (action of handActions(card); track action.id) {
                <button
                  class="hand-action"
                  type="button"
                  (click)="onHandAction($event, action.id, card)">
                  {{ action.label }}
                </button>
              }
            </div>
          }
          <ng-template cdkDragPreview [matchSize]="true">
            <img
              class="drag-preview-img"
              [src]="card.imageSmallUrl"
              [alt]="card.name"
              draggable="false" />
          </ng-template>
          <ng-template cdkDragPlaceholder>
            <div class="drag-placeholder"></div>
          </ng-template>
        </div>
      }
      @if (hand().length === 0) {
        <span class="empty-label">{{ 'GAME.HAND.NO_CARDS' | translate }}</span>
      }
    </div>

    @if (hoverPreview(); as preview) {
      <img
        class="hand-hover-preview-fixed"
        [src]="preview.card.imageLargeUrl"
        [alt]="preview.card.name"
        [style.left.px]="preview.left"
        [style.top.px]="preview.top"
        [style.width.px]="preview.width"
        draggable="false"
        aria-hidden="true"
      />
    }
  `,
  styles: [`
    :host { display: block; }
    .hand-zone {
      display: flex;
      justify-content: center;
      align-items: flex-end;
      height: var(--hand-zone-h, 130px);
      background: transparent;
      --hand-rest-y: calc(var(--hand-card-w, 122px) * .81);
    }
    .hand-card {
      position: relative;
      cursor: pointer;
      border-radius: 6px;
      transition: filter 0.15s ease, transform 0.18s cubic-bezier(.2,.78,.22,1);
      transform-origin: center bottom;
      margin: 0 -10px;
      transform: translateY(var(--hand-rest-y)) rotate(var(--fan-angle, 0deg));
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
      opacity: 0;
      transform: translate(-50%, 0);
    }
    .hand-card--selected::after {
      display: none;
    }
    .hand-card:not(.cdk-drag-preview):not(.cdk-drag-placeholder).playable:hover {
      z-index: 80;
      filter: drop-shadow(0 12px 18px rgba(0,0,0,.7)) brightness(1.08);
      transform:
        translateY(calc(var(--hand-rest-y) - 28px))
        rotate(var(--fan-angle, 0deg))
        scale(1.06);
    }
    .hand-card:not(.cdk-drag-preview):not(.cdk-drag-placeholder):not(.playable):hover {
      z-index: 80;
      filter: drop-shadow(0 8px 12px rgba(0,0,0,.55));
      transform:
        translateY(calc(var(--hand-rest-y) - 14px))
        rotate(var(--fan-angle, 0deg))
        scale(1.02);
    }
    /* Suppress hover lift while the user is dragging anything from the hand,
       otherwise the source card jumps as the cursor leaves its bounds. */
    .hand-zone.cdk-drop-list-dragging .hand-card:hover {
      transform: translateY(var(--hand-rest-y)) rotate(var(--fan-angle, 0deg));
    }
    .hand-card.cdk-drag-preview,
    .hand-card.cdk-drag-placeholder { transform: none !important; margin: 0; }
    .hand-card.card-highlight {
      filter: drop-shadow(0 0 6px rgba(251,191,36,.9)) drop-shadow(0 3px 5px rgba(0,0,0,.55));
    }
    .hand-card.cdk-drag-dragging {
      opacity: .28;
      filter: none;
      transition: opacity .08s linear;
    }
    .hand-zone.cdk-drop-list-dragging .hand-card:not(.cdk-drag-placeholder) {
      transition: transform 180ms cubic-bezier(.2,.8,.2,1);
    }
    .hand-card--from-prize {
      animation-name: hand-card-enter-left;
    }
    .hand-card--flight-landed {
      animation: none;
    }
    @keyframes hand-card-enter {
      from {
        opacity: 0;
        transform: translateY(var(--hand-rest-y)) translateX(60px) rotate(var(--fan-angle, 0deg)) scale(0.86);
      }
      60% {
        opacity: 1;
        transform: translateY(var(--hand-rest-y)) translateX(-6px) rotate(var(--fan-angle, 0deg)) scale(1.06);
      }
      to {
        opacity: 1;
        transform: translateY(var(--hand-rest-y)) translateX(0) rotate(var(--fan-angle, 0deg)) scale(1);
      }
    }
    @keyframes hand-card-enter-left {
      from {
        opacity: 0;
        transform: translateY(var(--hand-rest-y)) translateX(-60px) rotate(var(--fan-angle, 0deg)) scale(0.86);
      }
      60% {
        opacity: 1;
        transform: translateY(var(--hand-rest-y)) translateX(6px) rotate(var(--fan-angle, 0deg)) scale(1.06);
      }
      to {
        opacity: 1;
        transform: translateY(var(--hand-rest-y)) translateX(0) rotate(var(--fan-angle, 0deg)) scale(1);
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
    .hand-hover-preview-fixed {
      position: fixed;
      z-index: 10000;
      height: auto;
      display: block;
      border-radius: 8px;
      box-shadow: 0 18px 34px rgba(0,0,0,.72), 0 0 0 2px rgba(251,191,36,.54);
      pointer-events: none;
      user-select: none;
      -webkit-user-drag: none;
      animation: hand-preview-in .12s ease-out both;
    }
    @keyframes hand-preview-in {
      from { opacity: 0; transform: scale(.96); }
      to { opacity: 1; transform: scale(1); }
    }
    .drag-preview-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
      border-radius: 6px;
      box-shadow: none;
      outline: 0;
      border: 0;
      pointer-events: none;
      user-select: none;
    }
    .hand-actions {
      position: absolute;
      left: 50%;
      bottom: calc(100% + 8px);
      z-index: 40;
      display: flex;
      align-items: center;
      gap: 4px;
      width: max-content;
      max-width: min(260px, 82vw);
      padding: 5px;
      border: 1px solid rgba(251, 191, 36, .72);
      border-radius: 8px;
      background: rgba(6, 10, 24, .94);
      box-shadow: 0 10px 24px rgba(0,0,0,.55), 0 0 14px rgba(251,191,36,.22);
      transform: translateX(-50%);
    }
    .hand-action {
      min-height: 24px;
      padding: 0 8px;
      border: 1px solid rgba(251, 191, 36, .48);
      border-radius: 6px;
      background: rgba(15, 23, 42, .9);
      color: #f8fafc;
      font-size: .62rem;
      font-weight: 900;
      line-height: 1;
      white-space: nowrap;
      cursor: pointer;
      box-shadow: 0 3px 10px rgba(0,0,0,.32), inset 0 1px 0 rgba(255,255,255,.06);
    }
    .hand-action:hover,
    .hand-action:focus-visible {
      border-color: rgba(251, 191, 36, .88);
      background: rgba(251, 191, 36, .14);
      color: #fef3c7;
      outline: none;
    }
    .drag-placeholder {
      display: block;
      width: var(--hand-card-w, 122px);
      height: calc(var(--hand-card-w, 122px) * 1.4);
      background: rgba(251, 191, 36, .06);
      border: 1px dashed rgba(251, 191, 36, .24);
      border-radius: 6px;
      box-shadow: none;
      animation: drag-slot-pulse 900ms ease-in-out infinite;
    }
    @keyframes drag-slot-pulse {
      0%, 100% { opacity: .28; }
      50% { opacity: .52; }
    }
    .empty-label { color: #6b7280; font-size: 0.8rem; align-self: center; padding-bottom: 1rem; }
  `],
  host: { class: 'block' },
})
export class HandZoneComponent {
  private readonly buttonClickSound = new Audio('/audio/button-click.m4a');

  readonly hand = input<Card[]>([]);
  readonly connectedLists = input<string[]>([]);
  readonly gameId = input.required<number>();
  readonly playable = input<boolean>(false);
  readonly highlightMode = input<'BASIC_POKEMON' | 'NONE'>('NONE');
  readonly hasActive = input<boolean>(false);
  readonly benchSlotsRemaining = input<number>(0);
  readonly isSetup = input<boolean>(false);
  readonly prizeCardIds = input<Set<string>>(new Set());
  readonly flightLandedCardIds = input<Set<string>>(new Set());

  readonly actionEmitted = output<GameAction>();
  readonly cardClicked = output<Card>();
  readonly zoomRequested = output<string>();
  readonly draggingChange = output<boolean>();

  readonly selectedCardId = signal<string | null>(null);
  readonly draggingCardId = signal<string | null>(null);
  readonly hoverPreview = signal<HandHoverPreview | null>(null);

  readonly fanAngles = computed(() => {
    const n = this.hand().length;
    if (n <= 1) return this.hand().map(() => 0);
    const maxAngle = Math.min(4, n * 0.7);
    return this.hand().map((_, i) => {
      const t = (i / (n - 1)) * 2 - 1;
      return t * maxAngle;
    });
  });

  onCardPressed(event: MouseEvent, card: Card): void {
    event.preventDefault();
    event.stopPropagation();
    this.hoverPreview.set(null);
    this.selectedCardId.update((current) => current === card.id ? null : card.id);
  }

  onDragStarted(card: Card): void {
    this.selectedCardId.set(null);
    this.hoverPreview.set(null);
    this.draggingCardId.set(card.id);
    this.draggingChange.emit(true);
  }

  onDragEnded(): void {
    this.draggingCardId.set(null);
    this.draggingChange.emit(false);
  }

  showHoverPreview(event: MouseEvent, card: Card): void {
    if (this.selectedCardId() === card.id || this.draggingCardId() === card.id) return;
    const target = event.currentTarget as HTMLElement | null;
    if (!target) return;

    const rect = target.getBoundingClientRect();
    const width = rect.width * 1.5;
    const height = rect.height * 1.5;
    const left = Math.max(8, Math.min(window.innerWidth - width - 8, rect.left + rect.width / 2 - width / 2));
    const top = Math.max(8, Math.min(window.innerHeight - height - 8, rect.bottom - height));
    this.hoverPreview.set({ card, left, top, width });
  }

  hideHoverPreview(card: Card): void {
    if (this.hoverPreview()?.card.id === card.id) {
      this.hoverPreview.set(null);
    }
  }

  onHandAction(event: MouseEvent, actionId: HandActionId, card: Card): void {
    event.preventDefault();
    event.stopPropagation();
    this.playButtonClickSound();
    this.selectedCardId.set(null);
    this.hoverPreview.set(null);

    if (actionId === 'details') {
      this.zoomRequested.emit(card.id);
      return;
    }

    if (actionId === 'place-active') {
      this.cardClicked.emit(card);
      return;
    }

    if (actionId === 'place-bench') {
      this.actionEmitted.emit({
        type: this.isSetup() ? ActionType.PLACE_BENCH : ActionType.PLAY_BASIC_POKEMON,
        cardId: card.id,
      });
      return;
    }

    this.cardClicked.emit(card);
  }

  onContextMenu(event: MouseEvent, card: Card): void {
    event.preventDefault();
    event.stopPropagation();
    this.selectedCardId.set(null);
    this.hoverPreview.set(null);
    this.zoomRequested.emit(card.id);
  }

  private readonly translate = inject(TranslateService);
  private readonly gameService = inject(GameService);

  private playButtonClickSound(): void {
    this.buttonClickSound.currentTime = 0;
    this.buttonClickSound.volume = 0.5;
    this.buttonClickSound.play().catch(() => {
      // The first browser interaction may still be blocked in some contexts.
    });
  }

  isCardHighlighted(card: Card): boolean {
    if (this.highlightMode() !== 'BASIC_POKEMON') return false;
    const subs = card.subtypes ?? [];
    return isPokemonSupertype(card.supertype)
      && subs.includes('Basic')
      && !subs.includes('Restored')
      && !card.evolvesFrom;
  }

  handTooltip(card: Card): string {
    const name = card.name;
    if (!this.playable()) {
      return `${name} · ${this.translate.instant('GAME.HAND.CANNOT_PLAY')}`;
    }
    if (this.highlightMode() === 'BASIC_POKEMON' && this.isCardHighlighted(card)) {
      return `${name} · ${this.translate.instant('GAME.HAND.PLACE_BASIC')}`;
    }
    switch (resolveActionType(card)) {
      case ActionType.ATTACH_ENERGY:
        return `${name} · ${this.translate.instant('GAME.HAND.ATTACH_ENERGY_TOOLTIP')}`;
      case ActionType.PLAY_BASIC_POKEMON:
        return `${name} · ${this.translate.instant('GAME.HAND.PLAY_BASIC_TOOLTIP')}`;
      case ActionType.EVOLVE_POKEMON:
        return `${name} · ${this.translate.instant('GAME.HAND.EVOLVE_TOOLTIP')}`;
      case ActionType.PLAY_ITEM:
        return `${name} · ${this.translate.instant('GAME.HAND.PLAY_ITEM_TOOLTIP')}`;
      case ActionType.PLAY_SUPPORTER:
        return `${name} · ${this.translate.instant('GAME.HAND.PLAY_SUPPORTER_TOOLTIP')}`;
      case ActionType.PLAY_STADIUM:
        return `${name} · ${this.translate.instant('GAME.HAND.PLAY_STADIUM_TOOLTIP')}`;
      case ActionType.PLAY_TOOL:
        return `${name} · ${this.translate.instant('GAME.HAND.PLAY_TOOL_TOOLTIP')}`;
      default:
        return `${name} · ${this.translate.instant('GAME.HAND.VIEW_DETAILS_TOOLTIP')}`;
    }
  }

  handActions(card: Card): HandActionButton[] {
    const actions: HandActionButton[] = [];
    const subs = card.subtypes ?? [];
    const isBasicPokemon = isPokemonSupertype(card.supertype)
      && subs.includes('Basic')
      && !subs.includes('Restored');

    if (this.playable()) {
      if (this.isSetup() && isBasicPokemon) {
        if (!this.hasActive()) actions.push({ id: 'place-active', label: this.translate.instant('GAME.HAND.ACTIVE') });
        if (this.hasActive() && this.benchSlotsRemaining() > 0) actions.push({ id: 'place-bench', label: this.translate.instant('GAME.HAND.BENCH') });
      } else if (!this.isSetup()) {
        const actionType = resolveActionType(card);
        if (isBasicPokemon && this.benchSlotsRemaining() > 0) {
          actions.push({ id: 'place-bench', label: this.translate.instant('GAME.HAND.BENCH') });
        } else if (actionType !== null) {
          actions.push({ id: 'play', label: this.playLabel(actionType) });
        }
      }
    }

    actions.push({ id: 'details', label: this.translate.instant('GAME.HAND.DETAILS') });
    return actions;
  }

  private playLabel(actionType: ActionType): string {
    switch (actionType) {
      case ActionType.ATTACH_ENERGY:
        return this.translate.instant('GAME.HAND.ATTACH');
      case ActionType.EVOLVE_POKEMON:
        return this.translate.instant('GAME.HAND.EVOLVE');
      case ActionType.PLAY_TOOL:
        return this.translate.instant('GAME.HAND.TOOL');
      case ActionType.PLAY_STADIUM:
        return this.translate.instant('GAME.HAND.PLAY');
      case ActionType.PLAY_SUPPORTER:
        return this.translate.instant('GAME.HAND.PLAY');
      case ActionType.PLAY_ITEM:
        return this.translate.instant('GAME.HAND.PLAY');
      default:
        return this.translate.instant('GAME.HAND.PLAY');
    }
  }

  onDrop(event: CdkDragDrop<Card[]>): void {
    this.draggingChange.emit(false);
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
