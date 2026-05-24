import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CollectionService } from '../../../../shared/services/collection.service';
import { CollectionStats } from '../../../../shared/models/collection.models';

@Component({
  selector: 'app-collection-stats',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, DecimalPipe],
  template: `
    <div class="p-6 max-w-6xl mx-auto">
      <div class="mb-8">
        <h1 class="text-2xl font-bold text-gray-900">My Collection</h1>
        <p class="text-sm text-gray-500 mt-1">Track your card collection progress</p>
      </div>

      @if (!isLoading()) {
        <div class="space-y-8">
          <!-- Summary cards -->
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div class="bg-white border border-gray-200 rounded-lg p-5 shadow-sm">
              <div class="text-sm font-medium text-gray-500 mb-1">Completion</div>
              <div class="flex items-end gap-2">
                <span class="text-3xl font-bold text-gray-900">{{ stats().completionPercentage | number:'1.1-1' }}%</span>
                <span class="text-sm text-gray-500 mb-1">of {{ stats().totalCardsInSet }}</span>
              </div>
              <div class="w-full bg-gray-200 rounded-full h-2.5 mt-3">
                <div
                  class="bg-blue-600 h-2.5 rounded-full transition-all duration-500"
                  [style.width.%]="stats().completionPercentage"
                ></div>
              </div>
            </div>

            <div class="bg-white border border-gray-200 rounded-lg p-5 shadow-sm">
              <div class="text-sm font-medium text-gray-500 mb-1">Unique Cards</div>
              <div class="text-3xl font-bold text-gray-900">{{ stats().totalUniqueCards }}</div>
              <div class="text-sm text-gray-500 mt-1">Different cards owned</div>
            </div>

            <div class="bg-white border border-gray-200 rounded-lg p-5 shadow-sm">
              <div class="text-sm font-medium text-gray-500 mb-1">Total Cards</div>
              <div class="text-3xl font-bold text-gray-900">{{ stats().totalCardsWithQuantity }}</div>
              <div class="text-sm text-gray-500 mt-1">Including duplicates</div>
            </div>
          </div>

          <!-- Distributions -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            <!-- Rarity distribution -->
            <div class="bg-white border border-gray-200 rounded-lg p-5 shadow-sm">
              <h2 class="text-lg font-semibold text-gray-900 mb-4">Rarity Distribution</h2>
              <div class="space-y-3">
                @for (stat of stats().rarityDistribution; track stat.rarity) {
                  <div>
                    <div class="flex justify-between text-sm mb-1">
                      <span class="font-medium text-gray-700">{{ stat.rarity }}</span>
                      <span class="text-gray-500">{{ stat.count }} ({{ stat.percentage | number:'1.1-1' }}%)</span>
                    </div>
                    <div class="w-full bg-gray-200 rounded-full h-2">
                      <div
                        class="bg-indigo-500 h-2 rounded-full transition-all duration-500"
                        [style.width.%]="stat.percentage"
                      ></div>
                    </div>
                  </div>
                } @empty {
                  <p class="text-sm text-gray-500">No data available</p>
                }
              </div>
            </div>

            <!-- Type distribution -->
            <div class="bg-white border border-gray-200 rounded-lg p-5 shadow-sm">
              <h2 class="text-lg font-semibold text-gray-900 mb-4">Type Distribution</h2>
              <div class="space-y-3">
                @for (stat of stats().typeDistribution; track stat.supertype) {
                  <div>
                    <div class="flex justify-between text-sm mb-1">
                      <span class="font-medium text-gray-700">{{ stat.supertype }}</span>
                      <span class="text-gray-500">{{ stat.count }} ({{ stat.percentage | number:'1.1-1' }}%)</span>
                    </div>
                    <div class="w-full bg-gray-200 rounded-full h-2">
                      <div
                        class="bg-emerald-500 h-2 rounded-full transition-all duration-500"
                        [style.width.%]="stat.percentage"
                      ></div>
                    </div>
                  </div>
                } @empty {
                  <p class="text-sm text-gray-500">No data available</p>
                }
              </div>
            </div>
          </div>

          <!-- Recently obtained -->
          <div class="bg-white border border-gray-200 rounded-lg p-5 shadow-sm">
            <h2 class="text-lg font-semibold text-gray-900 mb-4">Recently Obtained</h2>
            <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
              @for (item of stats().recentlyObtained; track item.card.id) {
                <div class="text-center">
                  <img
                    [src]="item.card.imageSmallUrl"
                    [alt]="item.card.name"
                    class="w-full h-auto rounded-md shadow-sm mb-2 object-contain"
                    width="120"
                    height="168"
                  />
                  <div class="text-xs font-medium text-gray-900 truncate">{{ item.card.name }}</div>
                  <div class="text-xs text-gray-500">Qty: {{ item.quantity }}</div>
                  <div class="text-[10px] text-gray-400">{{ item.obtainedAt | date:'shortDate' }}</div>
                </div>
              } @empty {
                <div class="col-span-full text-center text-gray-500 py-6">
                  No recent cards obtained
                </div>
              }
            </div>
          </div>
        </div>
      }

      @if (isLoading()) {
        <div class="flex items-center justify-center py-16">
          <div class="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
        </div>
      }
    </div>
  `
})
export class CollectionStatsComponent implements OnInit {
  private readonly collectionService = inject(CollectionService);
  private readonly destroyRef = inject(DestroyRef);

  stats = signal<CollectionStats>({
    totalUniqueCards: 0,
    totalCardsInSet: 0,
    completionPercentage: 0,
    totalCardsWithQuantity: 0,
    rarityDistribution: [],
    typeDistribution: [],
    recentlyObtained: []
  });
  isLoading = signal(true);

  ngOnInit() {
    this.collectionService.getCollectionStats().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data: CollectionStats) => {
        this.stats.set(data);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
      }
    });
  }
}
