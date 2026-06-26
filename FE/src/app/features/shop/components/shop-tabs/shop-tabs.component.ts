import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NgIconComponent } from '@ng-icons/core';
import { AudioService } from '../../../../shared/services/audio.service';

export type ShopTabId = 'featured' | 'packs' | 'coins' | 'history';

export interface ShopTab {
  id: ShopTabId;
  label: string;
  icon: string;
}

@Component({
  selector: 'app-shop-tabs',
  imports: [TranslatePipe, NgIconComponent],
  templateUrl: './shop-tabs.component.html',
  styleUrl: './shop-tabs.component.css',
})
export class ShopTabsComponent {
  private readonly translate = inject(TranslateService);
  private readonly audioService = inject(AudioService);

  readonly activeTab = input.required<ShopTabId>();
  readonly tabChange = output<ShopTabId>();

  get tabs(): ShopTab[] {
    return [
      { id: 'featured', label: this.translate.instant('SHOP.TABS.FEATURED'), icon: 'heroSparkles' },
      { id: 'packs',    label: this.translate.instant('SHOP.TABS.PACKS'),    icon: 'heroRectangleStack' },
      { id: 'coins',    label: this.translate.instant('SHOP.TABS.COINS'),    icon: 'lucideHandCoins' },
      { id: 'history',  label: this.translate.instant('SHOP.TABS.HISTORY'),  icon: 'heroClipboardDocumentList' },
    ];
  }

  selectTab(tabId: ShopTabId): void {
    this.audioService.playSfx('/audio/button-click.m4a');
    this.tabChange.emit(tabId);
  }
}
