import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

export type ShopTabId = 'featured' | 'packs' | 'coins' | 'history';

export interface ShopTab {
  id: ShopTabId;
  label: string;
  icon: string;
}

@Component({
  selector: 'app-shop-tabs',
  standalone: true,
  imports: [],
  templateUrl: './shop-tabs.component.html',
  styleUrl: './shop-tabs.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShopTabsComponent {
  readonly activeTab = input.required<ShopTabId>();
  readonly tabChange = output<ShopTabId>();

  readonly tabs: ShopTab[] = [
    { id: 'featured', label: 'Featured', icon: '🏠' },
    { id: 'packs', label: 'Card Packs', icon: '🃏' },
    { id: 'coins', label: 'Coins', icon: '🪙' },
    { id: 'history', label: 'Purchase History', icon: '📋' },
  ];

  selectTab(tabId: ShopTabId): void {
    this.tabChange.emit(tabId);
  }
}
