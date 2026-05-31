import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

export type PackCategory = 'classic' | 'elemental';

@Component({
  selector: 'app-pack-category-selector',
  standalone: true,
  templateUrl: './pack-category-selector.component.html',
  styleUrl: './pack-category-selector.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PackCategorySelectorComponent {
  readonly selected = input.required<PackCategory>();

  readonly categoryChange = output<PackCategory>();

  select(category: PackCategory): void {
    if (this.selected() !== category) {
      this.categoryChange.emit(category);
    }
  }
}
