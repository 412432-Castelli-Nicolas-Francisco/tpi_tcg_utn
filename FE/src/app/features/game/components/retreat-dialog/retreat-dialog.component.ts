import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { AttachedEnergySummary, InPlayPokemonDTO } from '../../game-board/game.models';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

const DCE_ID = 'xy1-130';

function unitFor(cardId: string): number {
  return cardId === DCE_ID ? 2 : 1;
}

@Component({
  selector: 'app-retreat-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
  template: `
    <div class="fixed inset-0 z-[200] flex items-center justify-center bg-black/65">
      <div class="bg-[var(--bg-card,#1e2536)] border border-[var(--border-hover,#4a5568)] rounded-xl p-6 w-full max-w-md shadow-2xl text-[var(--text-primary,#e2e8f0)]">
        <h2 class="text-lg font-bold mb-4">{{ 'GAME.BOARD.RETREAT' | translate }}</h2>

        <section class="mb-5">
          <p class="text-sm font-semibold mb-2 text-[var(--text-secondary,#a0aec0)]">{{ 'GAME.BOARD.RETREAT_CHOOSE_REPLACEMENT' | translate }}</p>
          @if (bench().length === 0) {
            <p class="text-sm italic text-red-400">{{ 'GAME.BOARD.RETREAT_NO_BENCH' | translate }}</p>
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
              {{ 'GAME.BOARD.RETREAT_CHOOSE_ENERGIES' | translate }}
              <span
                class="ml-2 text-xs font-normal"
                [class.text-green-400]="paidUnits() >= active().retreatCost"
                [class.text-yellow-400]="paidUnits() < active().retreatCost"
              >
                ({{ 'GAME.BOARD.RETREAT_COVERS' | translate: { paid: paidUnits(), cost: active().retreatCost } }})
              </span>
            </p>
            @if (active().attachedEnergies.length === 0) {
              <p class="text-sm italic text-red-400">{{ 'GAME.BOARD.RETREAT_NO_ENERGIES' | translate }}</p>
            }
            <div class="flex flex-wrap gap-2">
              @for (energy of active().attachedEnergies; track $index) {
                <button
                  type="button"
                  class="retreat-chip"
                  [class.retreat-chip--selected]="selectedIndices().includes($index)"
                  (click)="toggleIndex($index)"
                >
                  {{ energyLabel(energy) }}
                </button>
              }
            </div>
          </section>
        }

        <div class="flex justify-end gap-3 mt-6">
          <button
            type="button"
            class="retreat-button"
            (click)="cancelled.emit()"
          >
            {{ 'COMMON.CANCEL' | translate }}
          </button>
          <button
            type="button"
            class="retreat-button"
            [disabled]="!canConfirm()"
            (click)="confirm()"
          >
            {{ 'GAME.BOARD.RETREAT_CONFIRM' | translate }}
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .retreat-chip,
    .retreat-button {
      border: 1px solid rgba(251, 191, 36, .5);
      border-radius: 7px;
      background: rgba(15, 23, 42, .9);
      color: #f8fafc;
      font-weight: 900;
      line-height: 1;
      cursor: pointer;
      box-shadow: 0 3px 10px rgba(0,0,0,.32), inset 0 1px 0 rgba(255,255,255,.06);
      transition: background .12s ease, border-color .12s ease, opacity .12s ease;
    }
    .retreat-chip {
      min-height: 26px;
      padding: .32rem .7rem;
      font-size: .72rem;
    }
    .retreat-button {
      min-height: 34px;
      padding: .48rem .9rem;
      font-size: .78rem;
    }
    .retreat-chip:hover,
    .retreat-button:hover:not(:disabled),
    .retreat-chip--selected {
      background: rgba(251, 191, 36, .14);
      border-color: rgba(251, 191, 36, .9);
      color: #fef3c7;
    }
    .retreat-button:disabled {
      cursor: not-allowed;
      opacity: .42;
      filter: grayscale(.45);
      box-shadow: none;
    }
  `],
})
export class RetreatDialogComponent {
  private readonly translate = inject(TranslateService);

  readonly bench = input.required<InPlayPokemonDTO[]>();
  readonly active = input.required<InPlayPokemonDTO>();
  readonly energySummaries = input<AttachedEnergySummary[]>([]);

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

  energyLabel(cardId: string): string {
    const summary = this.energySummaries().find(s => s.cardId === cardId);
    return summary?.name ?? cardId;
  }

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
