import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { CdkDropList, CdkDrag, CdkDragDrop, CdkDragEnd, CdkDragPlaceholder, CdkDragPreview } from '@angular/cdk/drag-drop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Card, isPokemonSupertype } from '../../../shared/models/card.models';
import { ActionType, GameAction } from '../game-board/game.models';
import { GameService } from '../game-board/game.service';
import { hasSubtype } from '../utils/game.utils';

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
    if (hasSubtype(card, 'Pokemon Tool')) return ActionType.PLAY_TOOL;
    if (hasSubtype(card, 'Supporter')) return ActionType.PLAY_SUPPORTER;
    if (hasSubtype(card, 'Stadium')) return ActionType.PLAY_STADIUM;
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

interface HandCardGroup {
  card: Card;
  count: number;
  lastIndex: number;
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
      [cdkDropListData]="visibleHandCards()"
      [cdkDropListSortingDisabled]="true"
      (cdkDropListDropped)="onDrop($event)"
      class="hand-zone"
      [class.hand-zone--dragging]="draggingCardId() !== null"
    >
      @for (group of visibleHand(); track group.card.id; let i = $index) {
        <div
          cdkDrag
          [cdkDragData]="group.card"
          [attr.data-card-id]="group.card.id"
          class="hand-card"
          [class.playable]="playable()"
          [class.card-highlight]="isCardHighlighted(group.card)"
          [class.hand-card--selected]="selectedCardId() === group.card.id"
          [class.hand-card--from-prize]="prizeCardIds().has(group.card.id)"
          [class.hand-card--flight-landed]="flightLandedCardIds().has(group.card.id)"
          [class.hand-card--unplayable]="unplayableCardIds().has(group.card.id) || isSameStadiumBlocked(group.card)"
          [attr.data-tooltip]="unplayableCardIds().has(group.card.id) ? unplayableTooltip(group.card) : handTooltip(group.card, group.count)"
          [attr.aria-label]="unplayableCardIds().has(group.card.id) ? unplayableTooltip(group.card) : handTooltip(group.card, group.count)"
          [style.--hand-enter-delay.ms]="0"
          [style.--fan-angle.deg]="fanAngles()[$index]"
          (click)="onCardPressed($event, group.card)"
          (mouseenter)="showHoverPreview($event, group.card)"
          (mousemove)="showHoverPreview($event, group.card)"
          (mouseleave)="hideHoverPreview(group.card)"
          (contextmenu)="onContextMenu($event, group.card)"
          (cdkDragStarted)="onDragStarted(group.card)"
          (cdkDragMoved)="onDragMoved()"
          (cdkDragEnded)="onDragEnded($event, group.card)"
        >
          @for (stackIndex of stackedBackCards(group.count); track stackIndex) {
            <img
              [src]="group.card.imageSmallUrl"
              [alt]=""
              class="card-img card-img--stack"
              [style.--stack-i]="stackIndex"
              loading="lazy"
              draggable="false"
              aria-hidden="true"
            />
          }
          <img
            [src]="group.card.imageSmallUrl"
            [alt]="group.card.name"
            class="card-img card-img--front"
            loading="lazy"
            draggable="false"
          />
          @if (group.count > 3) {
            <span class="hand-card-count hand-card-count--center" aria-hidden="true">×{{ group.count }}</span>
          }
          @if (selectedCardId() === group.card.id) {
            <div class="hand-actions" (click)="$event.stopPropagation()">
              @for (action of handActions(group.card); track action.id) {
                <button
                  class="hand-action"
                  type="button"
                  (click)="onHandAction($event, action.id, group.card)">
                  {{ action.label }}
                </button>
              }
            </div>
          }
          <ng-template cdkDragPreview [matchSize]="true">
            <img
              class="drag-preview-img"
              [src]="group.card.imageSmallUrl"
              [alt]="group.card.name"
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
      flex: 0 0 var(--hand-card-w, 122px);
      width: var(--hand-card-w, 122px);
      aspect-ratio: 2.5 / 3.5;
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
    /* The CDK drag host owns selection and dragging. Its image, stack and
       counters are visual layers, so they must expose one consistent cursor
       over the complete visible card. Action buttons override this below. */
    .hand-card * { cursor: inherit; }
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
      font-weight: 400;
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
    .hand-zone:not(.hand-zone--dragging) .hand-card:not(.cdk-drag-preview):not(.cdk-drag-placeholder).playable:hover {
      z-index: 80;
      filter: drop-shadow(0 12px 18px rgba(0,0,0,.7)) brightness(1.08);
      transform:
        translateY(calc(var(--hand-rest-y) - 28px))
        rotate(var(--fan-angle, 0deg))
        scale(1.06);
    }
    .hand-zone:not(.hand-zone--dragging) .hand-card:not(.cdk-drag-preview):not(.cdk-drag-placeholder):not(.playable):hover {
      z-index: 80;
      filter: drop-shadow(0 8px 12px rgba(0,0,0,.55));
      transform:
        translateY(calc(var(--hand-rest-y) - 14px))
        rotate(var(--fan-angle, 0deg))
        scale(1.02);
    }
    /* Suppress hover lift while the user is dragging anything from the hand,
       otherwise the source card jumps as the cursor leaves its bounds. */
    .hand-zone.hand-zone--dragging .hand-card:hover,
    .hand-zone.cdk-drop-list-dragging .hand-card:hover {
      z-index: auto;
      filter: drop-shadow(0 3px 5px rgba(0,0,0,.55));
      transform: translateY(var(--hand-rest-y)) rotate(var(--fan-angle, 0deg)) !important;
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
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
      border-radius: 6px;
      box-shadow: 0 2px 8px rgba(0,0,0,.6);
      pointer-events: none;
      user-select: none;
      -webkit-user-drag: none;
    }
    .card-img--front {
      z-index: 3;
    }
    .card-img--stack {
      z-index: calc(3 - var(--stack-i));
      opacity: .92;
      filter: brightness(.92) saturate(.96);
      transform:
        translate(
          calc(var(--stack-i) * 7px),
          calc(var(--stack-i) * -7px)
        )
        rotate(calc(var(--stack-i) * 1.7deg));
      box-shadow: 0 2px 7px rgba(0,0,0,.55);
    }
    .hand-card-count {
      position: absolute;
      left: 50%;
      top: -10px;
      z-index: 20;
      min-width: 32px;
      height: 26px;
      padding: 0 8px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border-radius: 999px;
      border: 1px solid rgba(251, 191, 36, .88);
      background: rgba(8, 13, 28, .95);
      color: #fef3c7;
      font-size: .72rem;
      font-weight: 600;
      line-height: 1;
      box-shadow: 0 6px 14px rgba(0,0,0,.48), 0 0 12px rgba(251,191,36,.24);
      pointer-events: none;
      transform: translateX(-50%);
    }
    .hand-card-count--center {
      letter-spacing: .01em;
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
      font-weight: 400;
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

    @media (max-width: 820px) {
      .hand-zone {
        overflow: visible;
        --hand-rest-y: calc(var(--hand-card-w, 94px) * .74);
      }

      .hand-card {
        margin-inline: -8px;
        border-radius: 5px;
      }

      .hand-zone:not(.hand-zone--dragging) .hand-card:not(.cdk-drag-preview):not(.cdk-drag-placeholder).playable:hover,
      .hand-zone:not(.hand-zone--dragging) .hand-card:not(.cdk-drag-preview):not(.cdk-drag-placeholder):not(.playable):hover {
        transform: translateY(calc(var(--hand-rest-y) - 12px)) rotate(var(--fan-angle, 0deg)) scale(1.02);
      }

      .hand-hover-preview-fixed {
        display: none;
      }

      .hand-actions {
        bottom: calc(100% + 5px);
        gap: 3px;
        max-width: min(300px, 92vw);
        padding: 4px;
      }

      .hand-action {
        min-height: 32px;
        padding-inline: 9px;
        font-size: .58rem;
      }
    }

    @media (max-width: 640px) {
      .hand-zone {
        justify-content: flex-start;
        align-items: flex-end;
        height: var(--hand-zone-h, 120px);
        min-width: 0;
        max-width: 100vw;
        padding: .45rem .7rem .3rem;
        box-sizing: border-box;
        overflow-x: auto;
        overflow-y: visible;
        overscroll-behavior-x: contain;
        scroll-snap-type: x proximity;
        -webkit-overflow-scrolling: touch;
        scrollbar-width: none;
        --hand-rest-y: calc(var(--hand-card-w, 78px) * .54);
      }

      .hand-zone::-webkit-scrollbar {
        display: none;
      }

      .hand-card {
        flex-basis: var(--hand-card-w, 78px);
        margin-inline: -4px;
        scroll-snap-align: center;
        touch-action: pan-x;
        transform: translateY(var(--hand-rest-y)) rotate(0deg);
      }

      .hand-zone:not(.hand-zone--dragging) .hand-card:not(.cdk-drag-preview):not(.cdk-drag-placeholder).playable:hover,
      .hand-zone:not(.hand-zone--dragging) .hand-card:not(.cdk-drag-preview):not(.cdk-drag-placeholder):not(.playable):hover {
        transform: translateY(calc(var(--hand-rest-y) - 8px)) rotate(0deg) scale(1.01);
      }

      .hand-actions {
        position: fixed;
        left: .75rem;
        right: .75rem;
        bottom: calc(var(--hand-zone-h, 120px) + 7.1rem + max(.45rem, env(safe-area-inset-bottom)));
        z-index: 10001;
        flex-wrap: wrap;
        justify-content: center;
        width: auto;
        max-width: none;
        padding: .42rem;
        transform: none;
        border-radius: 12px;
        background: rgba(4, 8, 18, .92);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
      }

      .hand-action {
        flex: 1 1 calc(50% - 4px);
        min-width: 7.2rem;
        min-height: 44px;
        padding: 0 .7rem;
        border-radius: 10px;
        font-size: .64rem;
      }

      .hand-card-count {
        top: -8px;
        min-width: 26px;
        height: 22px;
        padding-inline: 6px;
        font-size: .62rem;
      }
    }

    @media (max-width: 430px) {
      .hand-card {
        margin-inline: -5px;
      }

      .hand-action {
        min-width: 6.6rem;
        font-size: .58rem;
      }
    }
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
  readonly evolutionBlocked = input<boolean>(false);
  readonly prizeCardIds = input<Set<string>>(new Set());
  readonly flightLandedCardIds = input<Set<string>>(new Set());
  readonly unplayableCardIds = input<Set<string>>(new Set());
  readonly activeStadiumCardId = input<string | null>(null);

  readonly actionEmitted = output<GameAction>();
  readonly cardClicked = output<Card>();
  readonly zoomRequested = output<string>();
  readonly draggingChange = output<boolean>();
  readonly trainerDropped = output<Card>();

  readonly selectedCardId = signal<string | null>(null);
  readonly draggingCardId = signal<string | null>(null);
  readonly hoverPreview = signal<HandHoverPreview | null>(null);

  /** Used to delay draggingChange(false) so the hover-lift guard stays active
   *  through CDK's preview-removal animation after a drop. */
  private dragEndTimer: ReturnType<typeof setTimeout> | null = null;

  readonly visibleHand = computed<HandCardGroup[]>(() => {
    const groups = new Map<string, HandCardGroup>();
    this.hand().forEach((card, index) => {
      const existing = groups.get(card.id);
      if (existing) {
        existing.count++;
        existing.card = card;
        existing.lastIndex = index;
      } else {
        groups.set(card.id, { card, count: 1, lastIndex: index });
      }
    });
    return Array.from(groups.values()).sort((a, b) => a.lastIndex - b.lastIndex);
  });

  readonly visibleHandCards = computed<Card[]>(() => this.visibleHand().map(group => group.card));

  readonly fanAngles = computed(() => {
    const visible = this.visibleHand();
    const n = visible.length;
    if (n <= 1) return visible.map(() => 0);
    const maxAngle = Math.min(4, n * 0.7);
    return visible.map((_, i) => {
      const t = (i / (n - 1)) * 2 - 1;
      return t * maxAngle;
    });
  });

  stackedBackCards(count: number): number[] {
    const visibleBackCards = Math.min(Math.max(count, 1), 3) - 1;
    return Array.from({ length: visibleBackCards }, (_, index) => visibleBackCards - index);
  }

  onCardPressed(event: MouseEvent, card: Card): void {
    event.preventDefault();
    event.stopPropagation();
    this.hoverPreview.set(null);
    this.selectedCardId.update((current) => current === card.id ? null : card.id);
  }

  onDragStarted(card: Card): void {
    if (this.dragEndTimer !== null) {
      clearTimeout(this.dragEndTimer);
      this.dragEndTimer = null;
    }
    this.selectedCardId.set(null);
    this.hoverPreview.set(null);
    this.draggingCardId.set(card.id);
    this.draggingChange.emit(true);
  }

  onDragMoved(): void {
    this.hoverPreview.set(null);
    if (this.draggingCardId() !== null) {
      this.draggingChange.emit(true);
    }
  }

  onDragEnded(event: CdkDragEnd<Card>, card: Card): void {
    this.draggingCardId.set(null);
    const actionType = resolveActionType(card);
    if (
      this.playable()
      && card.supertype === 'Trainer'
      && !this.unplayableCardIds().has(card.id)
      && !(actionType === ActionType.PLAY_STADIUM && this.isSameStadiumBlocked(card))
      && event.source.dropContainer.id === 'hand-zone'
      && this.wasDroppedOutsideHand(event)
      && (actionType !== ActionType.PLAY_STADIUM || this.wasDroppedOnStadiumZone(event))
    ) {
      this.trainerDropped.emit(card);
    }
    // Delay the "drag stopped" signal so that suppressHoverLift stays true through
    // CDK's preview-removal animation. Without this delay, the browser fires
    // pointerenter on the active zone right after CDK removes the preview element,
    // and the hover-lift animation triggers incorrectly while the pointer is still
    // physically over the active pokemon card.
    if (this.dragEndTimer !== null) clearTimeout(this.dragEndTimer);
    this.dragEndTimer = setTimeout(() => {
      this.dragEndTimer = null;
      this.draggingChange.emit(false);
    }, 300);
  }

  private wasDroppedOutsideHand(event: CdkDragEnd<Card>): boolean {
    const { x, y } = event.dropPoint;
    return !document.elementFromPoint(x, y)?.closest('.hand-zone');
  }

  private wasDroppedOnStadiumZone(event: CdkDragEnd<Card>): boolean {
    const { x, y } = event.dropPoint;
    return !!document.elementFromPoint(x, y)?.closest('[data-stadium-drop-zone="player"]');
  }

  showHoverPreview(event: MouseEvent, card: Card): void {
    if (this.draggingCardId() !== null || this.selectedCardId() === card.id) return;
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

  isSameStadiumBlocked(card: Card): boolean {
    const activeId = this.activeStadiumCardId();
    return activeId !== null && card.id === activeId && hasSubtype(card, 'Stadium');
  }

  isCardHighlighted(card: Card): boolean {
    if (this.highlightMode() !== 'BASIC_POKEMON') return false;
    const subs = card.subtypes ?? [];
    return isPokemonSupertype(card.supertype)
      && subs.includes('Basic')
      && !subs.includes('Restored')
      && !card.evolvesFrom;
  }

  handTooltip(card: Card, count = 1): string {
    const name = count > 1 ? `${card.name} ×${count}` : card.name;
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
        if (this.isSameStadiumBlocked(card)) {
          return `${name} · ${this.translate.instant('GAME.HAND.STADIUM_ALREADY_ACTIVE')}`;
        }
        if (this.activeStadiumCardId() !== null) {
          return `${name} · ${this.translate.instant('GAME.HAND.STADIUM_WILL_REPLACE')}`;
        }
        return `${name} · ${this.translate.instant('GAME.HAND.PLAY_STADIUM_TOOLTIP')}`;
      case ActionType.PLAY_TOOL:
        return `${name} · ${this.translate.instant('GAME.HAND.PLAY_TOOL_TOOLTIP')}`;
      default:
        return `${name} · ${this.translate.instant('GAME.HAND.VIEW_DETAILS_TOOLTIP')}`;
    }
  }

  unplayableTooltip(card: Card): string {
    return `${card.name} · ${this.translate.instant('GAME.HAND.NO_EFFECT_TOOLTIP')}`;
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
        } else if (actionType !== null
            && !(actionType === ActionType.EVOLVE_POKEMON && this.evolutionBlocked())
            && !(actionType === ActionType.PLAY_STADIUM && this.isSameStadiumBlocked(card))) {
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
    if (actionType === ActionType.EVOLVE_POKEMON && this.evolutionBlocked()) return;
    if (actionType === ActionType.PLAY_STADIUM && this.isSameStadiumBlocked(card)) return;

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
