import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
} from '@angular/core';
import { InPlayPokemonDTO } from '../../models/game.models';

const DCE_ID = 'xy1-130';

function unitFor(cardId: string): number {
  return cardId === DCE_ID ? 2 : 1;
}

@Component({
  selector: 'app-retreat-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="fixed inset-0 z-[200] flex items-center justify-center bg-black/65">
      <div class="bg-[var(--bg-card,#1e2536)] border border-[var(--border-hover,#4a5568)] rounded-xl p-6 w-full max-w-md shadow-2xl text-[var(--text-primary,#e2e8f0)]">
        <h2 class="text-lg font-bold mb-4">Retreat</h2>

        <section class="mb-5">
          <p class="text-sm font-semibold mb-2 text-[var(--text-secondary,#a0aec0)]">Choose your replacement</p>
          @if (bench().length === 0) {
            <p class="text-sm italic text-red-400">No Pokémon on bench.</p>
          }
          @for (pokemon of bench(); track pokemon.instanceId) {
            <label class="flex items-center gap-3 p-2 rounded-lg cursor-pointer hover:bg-white/5 transition-colors">
              <input
                type="radio"
                class="accent-blue-400"
                [value]="pokemon.instanceId"
                [checked]="chosenBenchId() === pokemon.instanceId"
                (change)="chosenBenchId.set(pokemon.instanceId)"
              />
              <span class="text-sm">{{ pokemon.name }} ({{ pokemon.currentHp }}/{{ pokemon.maxHp }} HP)</span>
            </label>
          }
        </section>

        @if (active().retreatCost > 0) {
          <section class="mb-5">
            <p class="text-sm font-semibold mb-1 text-[var(--text-secondary,#a0aec0)]">
              Choose energies to discard
              <span
                class="ml-2 text-xs font-normal"
                [class.text-green-400]="paidUnits() >= active().retreatCost"
                [class.text-yellow-400]="paidUnits() < active().retreatCost"
              >
                (covers {{ paidUnits() }}/{{ active().retreatCost }})
              </span>
            </p>
            @if (active().attachedEnergies.length === 0) {
              <p class="text-sm italic text-red-400">No energies attached.</p>
            }
            <div class="flex flex-wrap gap-2">
              @for (energy of active().attachedEnergies; track $index) {
                <button
                  type="button"
                  class="px-3 py-1 rounded-full text-xs border transition-colors"
                  [class.bg-blue-500]="selectedIndices().includes($index)"
                  [class.border-blue-400]="selectedIndices().includes($index)"
                  [class.text-white]="selectedIndices().includes($index)"
                  [class.bg-transparent]="!selectedIndices().includes($index)"
                  [class.border-gray-500]="!selectedIndices().includes($index)"
                  [class.text-gray-300]="!selectedIndices().includes($index)"
                  (click)="toggleIndex($index)"
                >
                  {{ energy }}
                </button>
              }
            </div>
          </section>
        }

        <div class="flex justify-end gap-3 mt-6">
          <button
            type="button"
            class="px-4 py-2 rounded-lg text-sm border border-gray-600 text-gray-300 hover:bg-white/5 transition-colors"
            (click)="cancelled.emit()"
          >
            Cancel
          </button>
          <button
            type="button"
            class="px-4 py-2 rounded-lg text-sm font-semibold transition-colors"
            [class.bg-blue-500]="canConfirm()"
            [class.hover:bg-blue-600]="canConfirm()"
            [class.text-white]="canConfirm()"
            [class.bg-gray-700]="!canConfirm()"
            [class.text-gray-500]="!canConfirm()"
            [class.cursor-not-allowed]="!canConfirm()"
            [disabled]="!canConfirm()"
            (click)="confirm()"
          >
            Confirm Retreat
          </button>
        </div>
      </div>
    </div>
  `,
})
export class RetreatDialogComponent {
  readonly bench = input.required<InPlayPokemonDTO[]>();
  readonly active = input.required<InPlayPokemonDTO>();

  readonly confirmed = output<{ targetPokemonId: string; energyIndices: number[] }>();
  readonly cancelled = output<void>();

  readonly chosenBenchId = signal<string | null>(null);
  readonly selectedIndices = signal<number[]>([]);

  readonly paidUnits = computed(() =>
    this.selectedIndices().reduce(
      (acc, i) => acc + unitFor(this.active().attachedEnergies[i]),
      0
    )
  );

  readonly canConfirm = computed(
    () =>
      this.chosenBenchId() !== null &&
      (this.active().retreatCost === 0 || this.paidUnits() >= this.active().retreatCost)
  );

  toggleIndex(index: number): void {
    const current = this.selectedIndices();
    if (current.includes(index)) {
      this.selectedIndices.set(current.filter((i) => i !== index));
    } else {
      this.selectedIndices.set([...current, index]);
    }
  }

  confirm(): void {
    if (!this.canConfirm()) return;
    this.confirmed.emit({
      targetPokemonId: this.chosenBenchId()!,
      energyIndices: this.active().retreatCost === 0 ? [] : this.selectedIndices(),
    });
  }
}
