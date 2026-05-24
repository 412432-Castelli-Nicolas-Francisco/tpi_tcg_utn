import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DeckService } from '../../../../shared/services/deck.service';
import { DeckListItem } from '../../../../shared/models/card.models';

@Component({
  selector: 'app-deck-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe],
  template: `
    <div class="p-6 max-w-7xl mx-auto">
      <div class="flex items-center justify-between mb-6">
        <h1 class="text-2xl font-bold text-gray-900">My Decks</h1>
        <button
          class="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md font-medium transition-colors"
          (click)="onCreateDeck()"
        >
          Create New Deck
        </button>
      </div>

      @if (!isLoading()) {
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          @for (deck of decks(); track deck.id) {
            <div class="bg-white border border-gray-200 rounded-lg p-4 shadow-sm hover:shadow-md transition-shadow">
              <div class="flex items-center justify-between mb-2">
                <h3 class="text-lg font-semibold text-gray-900">{{ deck.name }}</h3>
                <span class="text-sm text-gray-600 font-medium">{{ deck.cardCount }} / 60</span>
              </div>

              <p class="text-sm text-gray-500 mb-4 min-h-[1.25rem]">
                {{ deck.description || 'No description' }}
              </p>

              <div class="flex gap-2">
                <button
                  class="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-1.5 rounded text-sm font-medium transition-colors"
                  (click)="onEditDeck(deck)"
                >
                  Edit
                </button>
                <button
                  class="flex-1 bg-red-50 hover:bg-red-100 text-red-600 px-3 py-1.5 rounded text-sm font-medium transition-colors"
                  (click)="onDeleteDeck(deck)"
                >
                  Delete
                </button>
              </div>

              <div class="text-xs text-gray-400 mt-3">
                Last modified: {{ deck.updatedAt | date:'short' }}
              </div>
            </div>
          } @empty {
            <div class="col-span-full text-center text-gray-500 py-12">
              No decks yet. Create your first deck!
            </div>
          }
        </div>
      }

      @if (isLoading()) {
        <div class="flex items-center justify-center py-12">
          <div class="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
        </div>
      }
    </div>
  `
})
export class DeckListComponent implements OnInit {
  private readonly deckService = inject(DeckService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  decks = signal<DeckListItem[]>([]);
  isLoading = signal(true);

  ngOnInit() {
    this.deckService.getMyDecks().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data: DeckListItem[]) => {
        this.decks.set(data);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
      }
    });
  }

  onCreateDeck() {
    this.router.navigate(['/launcher/decks/builder']);
  }

  onEditDeck(deck: DeckListItem) {
    this.router.navigate(['/launcher/decks/builder', deck.id]);
  }

  onDeleteDeck(deck: DeckListItem) {
    if (confirm(`Delete "${deck.name}"?`)) {
      this.deckService.deleteDeck(deck.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => {
          this.decks.set(this.decks().filter(d => d.id !== deck.id));
        }
      });
    }
  }
}
