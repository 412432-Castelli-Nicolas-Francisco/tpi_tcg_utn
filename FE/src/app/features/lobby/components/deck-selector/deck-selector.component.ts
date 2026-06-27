import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  Renderer2,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { A11yModule } from '@angular/cdk/a11y';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { DeckListItem } from '../../../../shared/models/card.models';
import { AudioService } from '../../../../shared/services/audio.service';

@Component({
  selector: 'app-deck-selector',
  imports: [A11yModule, TranslatePipe],
  templateUrl: './deck-selector.component.html',
  styleUrl: './deck-selector.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'cancelModal()',
    '(document:keydown.arrowleft)': 'onDocumentArrow(-1, $event)',
    '(document:keydown.arrowright)': 'onDocumentArrow(1, $event)',
  },
})
export class DeckSelectorComponent implements OnDestroy {
  readonly decks = input.required<DeckListItem[]>();
  readonly selectedDeckId = input<number | null>(null);
  readonly disabled = input(false);

  readonly deckSelected = output<number>();
  readonly favoriteChanged = output<number>();

  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly renderer = inject(Renderer2);
  readonly audioService = inject(AudioService);
  private readonly translate = inject(TranslateService);
  private triggerElement: HTMLElement | null = null;
  private previousBodyOverflow = '';
  private touchStartX: number | null = null;

  readonly isOpen = signal(false);
  readonly activeIndex = signal(0);
  readonly favoritePendingId = signal<number | null>(null);

  readonly selectedDeck = computed(
    () => this.decks().find((deck) => deck.id === this.selectedDeckId()) ?? null
  );
  readonly activeDeck = computed(() => this.decks()[this.activeIndex()] ?? null);

  openModal(event: Event): void {
    if (this.disabled() || this.decks().length === 0) return;
    this.audioService.playSfx('/audio/button-click.m4a');
    this.triggerElement = event.currentTarget as HTMLElement;
    const selectedIndex = this.decks().findIndex((deck) => deck.id === this.selectedDeckId());
    this.activeIndex.set(selectedIndex >= 0 ? selectedIndex : 0);
    this.previousBodyOverflow = document.body.style.overflow;
    this.renderer.setStyle(document.body, 'overflow', 'hidden');
    this.isOpen.set(true);
  }

  closeModal(): void {
    if (!this.isOpen()) return;
    this.isOpen.set(false);
    this.renderer.setStyle(document.body, 'overflow', this.previousBodyOverflow);
    queueMicrotask(() => this.triggerElement?.focus());
  }

  cancelModal(): void {
    this.audioService.playSfx('/audio/cancel_btn_sfx.mp3');
    this.closeModal();
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.cancelModal();
  }

  move(direction: number): void {
    const count = this.decks().length;
    if (count < 2) return;
    this.audioService.playSfx('/audio/button-click.m4a');
    this.activeIndex.update((index) => (index + direction + count) % count);
  }

  onDocumentArrow(direction: number, event: Event): void {
    if (!this.isOpen()) return;
    event.preventDefault();
    this.move(direction);
  }

  onDeckClick(deck: DeckListItem, index: number): void {
    this.audioService.playSfx('/audio/button-click.m4a');
    if (index !== this.activeIndex()) {
      this.activeIndex.set(index);
      return;
    }
    if (!this.isDeckValid(deck)) return;
    this.deckSelected.emit(deck.id);
    this.closeModal();
  }

  onFavoriteClick(event: Event, deck: DeckListItem): void {
    event.stopPropagation();
    if (this.favoritePendingId() !== null) return;
    this.audioService.playSfx('/audio/button-click.m4a');
    this.favoritePendingId.set(deck.id);
    this.favoriteChanged.emit(deck.id);
  }

  favoriteUpdateComplete(): void {
    this.favoritePendingId.set(null);
  }

  getCardStyle(index: number): Record<string, string> {
    const offset = this.getRelativeOffset(index);
    const distance = Math.abs(offset);
    const translateX = offset * 184;
    const translateZ = distance === 0 ? 90 : distance === 1 ? 10 : -80;
    const rotateY = offset * -24;
    const scale = distance === 0 ? 1 : distance === 1 ? 0.78 : 0.62;
    const opacity = distance === 0 ? 1 : distance === 1 ? 0.58 : 0.16;

    return {
      transform: `translateX(${translateX}px) translateZ(${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
      opacity: String(opacity),
      'z-index': String(20 - distance),
    };
  }

  isDeckValid(deck: DeckListItem): boolean {
    return deck.isValid ?? deck.cardCount === 60;
  }

  invalidReason(deck: DeckListItem): string {
    const error = deck.errors?.[0] ?? '';

    if (error.startsWith('DECK_SIZE_INVALID')) {
      return this.translate.instant('DECKS.VALIDATION.SIZE');
    }
    if (error.startsWith('NO_BASIC_POKEMON')) {
      return this.translate.instant('DECKS.VALIDATION.NO_BASIC');
    }
    if (error.startsWith('TOO_MANY_COPIES')) {
      const cardName = error.match(/card "(.+?)"/)?.[1];
      return this.translate.instant('DECKS.VALIDATION.COPIES', {
        name: cardName ?? this.translate.instant('DECKS.VALIDATION.UNKNOWN_CARD'),
      });
    }
    if (error.startsWith('TOO_MANY_ACE_SPEC')) {
      return this.translate.instant('DECKS.VALIDATION.ACE_SPEC');
    }
    if (error.startsWith('TOO_MANY_SPECIAL_ENERGIES')) {
      return this.translate.instant('DECKS.VALIDATION.SPECIAL_ENERGY');
    }

    return error
      ? this.translate.instant('DECKS.VALIDATION.GENERIC')
      : this.translate.instant('DECKS.VALIDATION.SIZE');
  }

  onTouchStart(event: TouchEvent): void {
    this.touchStartX = event.changedTouches[0]?.clientX ?? null;
  }

  onTouchEnd(event: TouchEvent): void {
    if (this.touchStartX === null) return;
    const endX = event.changedTouches[0]?.clientX ?? this.touchStartX;
    const delta = endX - this.touchStartX;
    this.touchStartX = null;
    if (Math.abs(delta) < 40) return;
    this.move(delta > 0 ? -1 : 1);
  }

  ngOnDestroy(): void {
    if (this.isOpen()) {
      this.renderer.setStyle(document.body, 'overflow', this.previousBodyOverflow);
    }
  }

  private getRelativeOffset(index: number): number {
    const count = this.decks().length;
    let offset = index - this.activeIndex();
    if (count > 2) {
      if (offset > count / 2) offset -= count;
      if (offset < -count / 2) offset += count;
    }
    return offset;
  }
}
