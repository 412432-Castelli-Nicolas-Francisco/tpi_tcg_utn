import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { NgIconComponent } from '@ng-icons/core';

export type PackCategory = 'classic' | 'elemental';

@Component({
  selector: 'app-pack-category-selector',
  standalone: true,
  imports: [TranslatePipe, NgIconComponent],
  templateUrl: './pack-category-selector.component.html',
  styleUrl: './pack-category-selector.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PackCategorySelectorComponent {
  readonly selected = input.required<PackCategory>();

  readonly categoryChange = output<PackCategory>();

  readonly categoryIcons: Record<PackCategory, string> = {
    classic:   'heroGlobeAmericas',
    elemental: 'heroBolt',
  };

  select(category: PackCategory): void {
    if (this.selected() !== category) {
      this.categoryChange.emit(category);
    }
  }
}
