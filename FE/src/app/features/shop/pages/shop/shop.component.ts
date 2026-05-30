import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { Subject, catchError, exhaustMap, filter, interval, map, of, take, takeUntil } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { ShopService } from '../../../../shared/services/shop.service';
import { BoosterPack, CoinPackage, PaymentHistory } from '../../../../shared/models/shop.models';
import { Card } from '../../../../shared/models/card.models';
import { ShopThemeService } from '../../services/shop-theme.service';

import { ShopTabsComponent, ShopTabId } from '../../components/shop-tabs/shop-tabs.component';
import { ShopHeroBannerComponent } from '../../components/shop-hero-banner/shop-hero-banner.component';
import { PackCarouselComponent } from '../../components/pack-carousel/pack-carousel.component';
import { PackCardComponent } from '../../components/pack-card/pack-card.component';
import { CoinPackageGridComponent } from '../../components/coin-package-grid/coin-package-grid.component';
import { PurchaseHistoryComponent } from '../../components/purchase-history/purchase-history.component';
import { PackOpeningOverlayComponent } from '../../components/pack-opening-overlay/pack-opening-overlay.component';
import { QuantitySelectorModalComponent } from '../../components/quantity-selector-modal/quantity-selector-modal.component';

interface RevealedCard {
  id: string; name: string; emoji: string; type: string; typeIcon: string;
  rarity: string; hp: string | number; isNew: boolean; imageUrl: string;
}

function cardToRevealed(card: Card): RevealedCard {
  return {
    id: card.id,
    name: card.name,
    emoji: '🃏',
    type: card.types?.[0] ?? card.supertype,
    typeIcon: '🃏',
    rarity: card.rarity ?? 'Common',
    hp: card.hp ?? 0,
    isNew: true,
    imageUrl: card.imageSmallUrl ?? '',
  };
}

@Component({
  selector: 'app-shop',
  standalone: true,
  imports: [
    ShopTabsComponent,
    ShopHeroBannerComponent,
    PackCarouselComponent,
    PackCardComponent,
    CoinPackageGridComponent,
    PurchaseHistoryComponent,
    PackOpeningOverlayComponent,
    QuantitySelectorModalComponent,
  ],
  templateUrl: './shop.component.html',
  styleUrl: './shop.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShopComponent implements OnInit, OnDestroy {
  private readonly shopService = inject(ShopService);
  private readonly themeService = inject(ShopThemeService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroy$ = new Subject<void>();

  readonly activeTab = signal<ShopTabId>('featured');
  readonly packs = signal<BoosterPack[]>([]);
  readonly packsLoading = signal(true);
  readonly balance = computed(() => this.shopService.balance());

  readonly errorMsg = signal('');

  readonly coinPackages = signal<CoinPackage[]>([]);
  readonly coinPackagesLoading = signal(true);
  readonly buyingPackageId = signal<string | null>(null);
  readonly confirmingPayment = signal(false);
  readonly paymentStatus = signal<'success' | 'pending' | 'failure' | null>(null);

  readonly paymentHistory = signal<PaymentHistory[]>([]);
  readonly historyLoading = signal(true);

  readonly coinDelta = signal<number | null>(null);

  // Multi-pack opening state
  readonly openingPack = signal<BoosterPack | null>(null);
  readonly openingCards = signal<RevealedCard[]>([]);
  readonly openingPackIndex = signal(0);
  readonly totalPacksToOpen = signal(0);

  // Quantity modal
  readonly selectedPackForModal = signal<BoosterPack | null>(null);
  readonly isOpening = computed(() => this.openingPack() !== null);
  readonly isModalOpen = computed(() => this.selectedPackForModal() !== null);

  ngOnInit() {
    this.loadPacks();
    this.loadCoinPackages();
    this.loadHistory();
    this.handlePaymentCallback();
  }

  private loadPacks(): void {
    this.shopService.getPacks().subscribe({
      next: p => { this.packs.set(p); this.packsLoading.set(false); },
      error: () => { this.packsLoading.set(false); this.errorMsg.set('Failed to load packs.'); },
    });
    this.shopService.getBalance().subscribe({ error: () => {} });
  }

  private loadCoinPackages(): void {
    this.shopService.getCoinPackages().subscribe({
      next: pkgs => { this.coinPackages.set(pkgs); this.coinPackagesLoading.set(false); },
      error: () => this.coinPackagesLoading.set(false),
    });
  }

  private loadHistory(): void {
    this.shopService.getPaymentHistory().subscribe({
      next: page => { this.paymentHistory.set(page.content); this.historyLoading.set(false); },
      error: () => this.historyLoading.set(false),
    });
  }

  private handlePaymentCallback(): void {
    const status = this.route.snapshot.queryParamMap.get('payment') as 'success' | 'pending' | 'failure' | null;
    if (!status) {
      this.checkPendingPayment();
      return;
    }

    this.paymentStatus.set(status);
    sessionStorage.removeItem('pendingMpPaymentId');

    if (status === 'success') {
      const paymentId = this.route.snapshot.queryParamMap.get('payment_id')
        ?? this.route.snapshot.queryParamMap.get('collection_id');
      if (paymentId) {
        this.shopService.confirmPayment(paymentId).subscribe({
          next: () => this.shopService.getBalance().subscribe({ error: () => {} }),
          error: () => {
            this.errorMsg.set('Payment approved but coins could not be credited yet.');
            this.shopService.getBalance().subscribe({ error: () => {} });
          },
        });
      } else {
        this.shopService.getBalance().subscribe({ error: () => {} });
      }
    }
    setTimeout(() => this.paymentStatus.set(null), 8000);
  }

  private checkPendingPayment(): void {
    const pendingId = sessionStorage.getItem('pendingMpPaymentId');
    if (!pendingId) return;

    this.shopService.confirmPending(Number(pendingId)).subscribe({
      next: () => {
        sessionStorage.removeItem('pendingMpPaymentId');
        this.paymentStatus.set('success');
        this.shopService.getBalance().subscribe({ error: () => {} });
        setTimeout(() => this.paymentStatus.set(null), 8000);
      },
      error: () => {
        sessionStorage.removeItem('pendingMpPaymentId');
        this.shopService.getBalance().subscribe({ error: () => {} });
      },
    });
  }

  onTabChange(tabId: ShopTabId): void {
    this.activeTab.set(tabId);
  }

  onBrowsePacks(): void {
    this.activeTab.set('packs');
  }

  /** Called from carousel or grid when user clicks BUY */
  onBuyPack(pack: BoosterPack): void {
    this.selectedPackForModal.set(pack);
  }

  /** Modal confirmed with quantity */
  onModalConfirm(quantity: number): void {
    const pack = this.selectedPackForModal();
    this.selectedPackForModal.set(null);
    if (!pack) return;

    this.totalPacksToOpen.set(quantity);
    this.openingPackIndex.set(0);
    this.openNextPack(pack);
  }

  /** Modal cancelled */
  onModalCancel(): void {
    this.selectedPackForModal.set(null);
  }

  /** Open one pack in the sequence */
  private openNextPack(pack: BoosterPack): void {
    const index = this.openingPackIndex();
    if (index >= this.totalPacksToOpen()) {
      // All packs opened
      this.openingPack.set(null);
      this.openingPackIndex.set(0);
      this.totalPacksToOpen.set(0);
      return;
    }

    this.shopService.openPack(pack.id).subscribe({
      next: result => {
        this.coinDelta.set(-pack.priceCoins);
        setTimeout(() => this.coinDelta.set(null), 1400);
        this.openingPack.set(pack);
        this.openingCards.set(result.cards.map(cardToRevealed));
        this.openingPackIndex.set(index);
      },
      error: (err) => {
        const msg = err?.error?.message ?? err?.message ?? 'Failed to open pack';
        this.errorMsg.set(msg);
        this.openingPack.set(null);
      },
    });
  }

  /** User closed the overlay after viewing a pack */
  onCloseOverlay(): void {
    const pack = this.openingPack();
    this.openingPack.set(null);

    if (pack && this.openingPackIndex() + 1 < this.totalPacksToOpen()) {
      // More packs to open - continue sequence
      this.openingPackIndex.update(i => i + 1);
      setTimeout(() => this.openNextPack(pack), 300);
    } else {
      // All done
      this.openingPackIndex.set(0);
      this.totalPacksToOpen.set(0);
    }
  }

  onBuyCoins(pkg: CoinPackage): void {
    if (this.buyingPackageId()) return;
    this.buyingPackageId.set(pkg.id);
    this.errorMsg.set('');

    this.shopService.createPreference(pkg.id).pipe(take(1)).subscribe({
      next: ({ checkoutUrl, localPaymentId }) => {
        if (!checkoutUrl) {
          this.errorMsg.set('Could not open Mercado Pago.');
          this.buyingPackageId.set(null);
          return;
        }
        window.open(checkoutUrl, '_blank');
        this.confirmingPayment.set(true);
        this.startPaymentPolling(localPaymentId);
      },
      error: (err) => {
        const detail = err?.error?.message ?? err?.message;
        this.errorMsg.set(detail ? `Payment initiation failed: ${detail}` : 'Payment initiation failed.');
        this.buyingPackageId.set(null);
      },
    });
  }

  private startPaymentPolling(localPaymentId: number): void {
    const stopPoll$ = new Subject<void>();
    const MAX_ATTEMPTS = 40;
    let attempts = 0;

    const timeoutId = setTimeout(() => {
      stopPoll$.next();
      this.confirmingPayment.set(false);
      this.buyingPackageId.set(null);
      this.errorMsg.set('Payment timeout. If you paid, your balance will update shortly.');
    }, 120000);

    interval(3000).pipe(
      takeUntil(stopPoll$),
      takeUntil(this.destroy$),
      exhaustMap(() =>
        this.shopService.confirmPending(localPaymentId).pipe(
          map(() => true),
          catchError(() => { attempts++; return of(false); })
        )
      ),
      filter(confirmed => confirmed || attempts >= MAX_ATTEMPTS),
      take(1)
    ).subscribe({
      next: (confirmed) => {
        clearTimeout(timeoutId);
        stopPoll$.next();
        this.confirmingPayment.set(false);
        this.buyingPackageId.set(null);
        if (confirmed) {
          this.paymentStatus.set('success');
          this.shopService.getBalance().subscribe({ error: () => {} });
          setTimeout(() => this.paymentStatus.set(null), 8000);
        }
      }
    });
  }

  getOpeningTheme() {
    const pack = this.openingPack();
    if (!pack) return null;
    const index = this.packs().findIndex(p => p.id === pack.id);
    return this.themeService.getTheme(pack, index);
  }

  getPackTheme(pack: BoosterPack): ReturnType<typeof this.themeService.getTheme> {
    const index = this.packs().findIndex(p => p.id === pack.id);
    return this.themeService.getTheme(pack, index);
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
