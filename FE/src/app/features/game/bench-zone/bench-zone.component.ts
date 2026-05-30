import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { CdkDropList, CdkDragDrop } from '@angular/cdk/drag-drop';
import { InPlayPokemonDTO } from '../game-board/game.models';
import { PokemonZoneComponent } from '../pokemon-zone/pokemon-zone.component';

const BENCH_SIZE = 5;

@Component({
  selector: 'app-bench-zone',
  standalone: true,
  imports: [CdkDropList, PokemonZoneComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './bench-zone.component.html',
  styleUrl: './bench-zone.component.css',
  host: { class: 'block' },
})
export class BenchZoneComponent {
  readonly bench = input<InPlayPokemonDTO[]>([]);
  readonly connectedLists = input<string[]>([]);
  readonly selectedIndex = input<number>(-1);
  readonly idPrefix = input<string>('bench');
  readonly highlight = input<boolean>(false);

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
    const pokemon = this.bench()[index];
    if (pokemon) return `${this.idPrefix()}-${pokemon.instanceId}`;
    return `${this.idPrefix()}-${index}`;
  }

  onDrop(event: CdkDragDrop<unknown>, slotIndex: number): void {
    this.cardDropped.emit({ event, slotIndex });
  }
}
