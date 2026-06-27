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
import { GameModalComponent } from '../game-modal/game-modal.component';
import { A11yModule } from '@angular/cdk/a11y';

const DCE_ID = 'xy1-130';

function unitFor(cardId: string): number {
  return cardId === DCE_ID ? 2 : 1;
}

@Component({
  selector: 'app-retreat-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, GameModalComponent, A11yModule],
  template: `
    <app-game-modal
      titleId="retreat-dialog-title"
      descriptionId="retreat-dialog-description"
      size="medium"
    >
      <span game-modal-eyebrow class="game-modal-eyebrow">
        {{ 'GAME.MODAL.ACTION_REQUIRED' | translate }}
      </span>
      <h2 game-modal-title id="retreat-dialog-title" class="game-modal-title">
        {{ 'GAME.BOARD.RETREAT' | translate }}
      </h2>
      <p game-modal-description id="retreat-dialog-description" class="game-modal-description">
        {{ 'GAME.BOARD.RETREAT_DESCRIPTION' | translate }}
      </p>

      <div class="retreat-content">
        <section class="retreat-section">
          <p class="retreat-section__title">{{ 'GAME.BOARD.RETREAT_CHOOSE_REPLACEMENT' | translate }}</p>
          @if (bench().length === 0) {
            <p class="retreat-empty">{{ 'GAME.BOARD.RETREAT_NO_BENCH' | translate }}</p>
          }
          <div class="retreat-options">
            @for (pokemon of bench(); track pokemon.instanceId) {
              <label
                class="retreat-option"
                [class.retreat-option--selected]="chosenBenchId() === pokemon.instanceId"
              >
              <input
                type="radio"
                name="retreat-replacement"
                [value]="pokemon.instanceId"
                [checked]="chosenBenchId() === pokemon.instanceId"
                (change)="chosenBenchId.set(pokemon.instanceId)"
              />
                <span>
                  <strong>{{ pokemon.name }}</strong>
                  <small>{{ pokemon.currentHp }}/{{ pokemon.maxHp }} HP</small>
                </span>
              </label>
            }
          </div>
        </section>

        @if (active().retreatCost > 0) {
          <section class="retreat-section">
            <p class="retreat-section__title retreat-section__title--split">
              {{ 'GAME.BOARD.RETREAT_CHOOSE_ENERGIES' | translate }}
              <span
                class="retreat-cost"
                [class.retreat-cost--ready]="paidUnits() >= active().retreatCost"
              >
                {{ 'GAME.BOARD.RETREAT_COVERS' | translate: { paid: paidUnits(), cost: active().retreatCost } }}
              </span>
            </p>
            @if (active().attachedEnergies.length === 0) {
              <p class="retreat-empty">{{ 'GAME.BOARD.RETREAT_NO_ENERGIES' | translate }}</p>
            }
            <div class="retreat-chips">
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
      </div>

      <div game-modal-actions class="game-modal-actions">
        <button type="button" class="game-modal-button" (click)="cancelled.emit()">
          {{ 'COMMON.CANCEL' | translate }}
        </button>
        <button
          type="button"
          class="game-modal-button game-modal-button--primary"
          [disabled]="!canConfirm()"
          cdkFocusInitial
          (click)="confirm()"
        >
          {{ 'GAME.BOARD.RETREAT_CONFIRM' | translate }}
        </button>
      </div>
    </app-game-modal>
  `,
  styles: [`
    .retreat-content {
      display: grid;
      gap: 1rem;
    }
    .retreat-section {
      padding: .9rem;
      border: 1px solid rgba(255, 255, 255, .085);
      border-radius: .8rem;
      background: rgba(255, 255, 255, .025);
    }
    .retreat-section__title {
      margin: 0 0 .7rem;
      color: #ded9e5;
      font-size: .78rem;
      font-weight: 500;
      line-height: 1.35;
    }
    .retreat-section__title--split {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: .75rem;
    }
    .retreat-options {
      display: grid;
      gap: .45rem;
    }
    .retreat-option {
      display: flex;
      align-items: center;
      gap: .75rem;
      min-height: 3.1rem;
      padding: .55rem .7rem;
      border: 1px solid transparent;
      border-radius: .7rem;
      background: rgba(255, 255, 255, .025);
      cursor: pointer;
      transition: background 150ms ease, border-color 150ms ease;
    }
    .retreat-option:hover,
    .retreat-option--selected {
      border-color: rgba(232, 197, 71, .48);
      background: rgba(201, 162, 39, .09);
    }
    .retreat-option input {
      width: 1.1rem;
      height: 1.1rem;
      accent-color: var(--gold-light);
    }
    .retreat-option span {
      display: grid;
      gap: .18rem;
    }
    .retreat-option strong {
      color: var(--text-primary);
      font-size: .82rem;
    }
    .retreat-option small {
      color: var(--text-secondary);
      font-size: .68rem;
    }
    .retreat-empty {
      margin: 0;
      color: #fca5a5;
      font-size: .78rem;
      line-height: 1.45;
    }
    .retreat-cost {
      flex: 0 0 auto;
      padding: .25rem .5rem;
      border-radius: 999px;
      background: rgba(245, 158, 11, .12);
      color: #fcd34d;
      font-size: .66rem;
      font-weight: 500;
    }
    .retreat-cost--ready {
      background: rgba(34, 197, 94, .12);
      color: #86efac;
    }
    .retreat-chips {
      display: flex;
      flex-wrap: wrap;
      gap: .5rem;
    }
    .retreat-chip {
      min-height: 2.6rem;
      padding: .55rem .75rem;
      border: 1px solid rgba(255, 255, 255, .13);
      border-radius: .65rem;
      background: rgba(255, 255, 255, .04);
      color: #d8d3df;
      font: inherit;
      font-size: .72rem;
      font-weight: 400;
      cursor: pointer;
      transition: background 150ms ease, border-color 150ms ease, color 150ms ease;
    }
    .retreat-chip:hover,
    .retreat-chip--selected {
      background: rgba(201, 162, 39, .12);
      border-color: rgba(232, 197, 71, .65);
      color: #fef3c7;
    }
    .retreat-chip:focus-visible,
    .retreat-option:has(input:focus-visible) {
      outline: 3px solid rgba(251, 191, 36, .42);
      outline-offset: 2px;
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
