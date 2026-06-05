<<<<<<< HEAD
import { Component, input, output } from '@angular/core';
=======
import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
>>>>>>> 14de49e (feat(i18n): translate shop components)

export type ShopTabId = 'featured' | 'packs' | 'coins' | 'history';

export interface ShopTab {
  id: ShopTabId;
  label: string;
  icon: string;
}

@Component({
  selector: 'app-shop-tabs',
  standalone: true,
  imports: [TranslatePipe],
  templateUrl: './shop-tabs.component.html',
  styleUrl: './shop-tabs.component.css',
})
export class ShopTabsComponent {
  private readonly translate = inject(TranslateService);

  readonly activeTab = input.required<ShopTabId>();
  readonly tabChange = output<ShopTabId>();

  get tabs(): ShopTab[] {
    return [
      { id: 'featured', label: this.translate.instant('SHOP.TABS.FEATURED'), icon: '🏠' },
      { id: 'packs', label: this.translate.instant('SHOP.TABS.PACKS'), icon: '🃏' },
      { id: 'coins', label: this.translate.instant('SHOP.TABS.COINS'), icon: '🪙' },
      { id: 'history', label: this.translate.instant('SHOP.TABS.HISTORY'), icon: '📋' },
    ];
  }

  selectTab(tabId: ShopTabId): void {
    this.tabChange.emit(tabId);
  }
}
