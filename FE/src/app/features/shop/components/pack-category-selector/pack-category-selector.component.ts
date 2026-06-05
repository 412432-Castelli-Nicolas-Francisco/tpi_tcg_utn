import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

export type PackCategory = 'classic' | 'elemental';

@Component({
  selector: 'app-pack-category-selector',
  standalone: true,
  imports: [TranslatePipe],
  templateUrl: './pack-category-selector.component.html',
  styleUrl: './pack-category-selector.component.css',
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
