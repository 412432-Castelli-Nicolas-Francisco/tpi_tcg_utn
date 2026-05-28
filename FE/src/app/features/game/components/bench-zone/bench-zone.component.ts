import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { CdkDropList, CdkDragDrop } from '@angular/cdk/drag-drop';
import { InPlayPokemonDTO } from '../../models/game.models';
import { PokemonZoneComponent } from '../pokemon-zone/pokemon-zone.component';

const BENCH_SIZE = 5;

@Component({
  selector: 'app-bench-zone',
  standalone: true,
  imports: [CdkDropList, PokemonZoneComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bench-zone">
      @for (slot of slots(); track $index) {
        <div
          cdkDropList
          [id]="dropListId($index)"
          [cdkDropListConnectedTo]="connectedLists()"
          (cdkDropListDropped)="onDrop($event, $index)"
          class="bench-slot"
        >
          <app-pokemon-zone
            [pokemon]="slot"
            [selected]="selectedIndex() === $index"
            emptyLabel="Bench"
            (select)="slotSelected.emit({ pokemon: $event, index: $index })"
          />
        </div>
      }
    </div>
  `,
  styles: [`
    .bench-zone {
      display: flex;
      gap: 0.5rem;
      padding: 0.5rem;
    }
    .bench-slot {
      min-width: 100px;
      min-height: 140px;
    }
  `],
  host: { class: 'block' },
})
export class BenchZoneComponent {
  readonly bench = input<InPlayPokemonDTO[]>([]);
  readonly connectedLists = input<string[]>([]);
  readonly selectedIndex = input<number>(-1);
  readonly idPrefix = input<string>('bench');

  readonly slotSelected = output<{ pokemon: InPlayPokemonDTO; index: number }>();
  readonly cardDropped = output<{ event: CdkDragDrop<unknown>; slotIndex: number }>();

  slots(): (InPlayPokemonDTO | null)[] {
    const result: (InPlayPokemonDTO | null)[] = [];
    for (let i = 0; i < BENCH_SIZE; i++) {
      result.push(this.bench()[i] ?? null);
    }
    return result;
  }

  dropListId(index: number): string {
    return `${this.idPrefix()}-${index}`;
  }

  onDrop(event: CdkDragDrop<unknown>, slotIndex: number): void {
    this.cardDropped.emit({ event, slotIndex });
  }
}
