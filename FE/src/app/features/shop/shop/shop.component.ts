import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { Subject, catchError, exhaustMap, filter, interval, map, of, take, takeUntil } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { ShopService } from '../../../shared/services/shop.service';
import { CollectionService } from '../../../shared/services/collection.service';
import { AudioService } from '../../../shared/services/audio.service';
import { BoosterPack, CoinPackage, PageResponse, PaymentHistory } from '../../../shared/models/shop.models';
import { Card } from '../../../shared/models/card.models';
import { ShopThemeService } from '../services/shop-theme.service';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { ShopTabsComponent, ShopTabId } from '../components/shop-tabs/shop-tabs.component';
import { PackCarouselComponent } from '../components/pack-carousel/pack-carousel.component';
import { ClassicPackShelfComponent } from '../components/classic-pack-shelf/classic-pack-shelf.component';
import { ElementalPackGridComponent } from '../components/elemental-pack-grid/elemental-pack-grid.component';
import { PackCategorySelectorComponent } from '../components/pack-category-selector/pack-category-selector.component';
import { CoinPackageGridComponent } from '../components/coin-package-grid/coin-package-grid.component';
import { PurchaseHistoryComponent } from '../components/purchase-history/purchase-history.component';
import { PackOpeningOverlayComponent } from '../components/pack-opening-overlay/pack-opening-overlay.component';
import { QuantitySelectorModalComponent } from '../components/quantity-selector-modal/quantity-selector-modal.component';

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
    PackCarouselComponent,
    ClassicPackShelfComponent,
    ElementalPackGridComponent,
    PackCategorySelectorComponent,
    CoinPackageGridComponent,
    PurchaseHistoryComponent,
    PackOpeningOverlayComponent,
    QuantitySelectorModalComponent,
    TranslatePipe,
  ],
  templateUrl: './shop.component.html',
  styleUrl: './shop.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShopComponent implements OnInit, OnDestroy {
  private readonly translate = inject(TranslateService);
  private readonly shopService = inject(ShopService);
  private readonly collectionService = inject(CollectionService);
  private readonly themeService = inject(ShopThemeService);
  private readonly audioService = inject(AudioService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroy$ = new Subject<void>();

  private readonly CASH_REGISTER_SFX = '/audio/cash-register.m4a';

  readonly activeTab = signal<ShopTabId>('featured');
  readonly packs = signal<BoosterPack[]>([]);
  readonly packsLoading = signal(true);
  readonly balance = computed(() => this.shopService.balance());

  readonly classicPacks = computed(() => this.packs().filter(p => !p.elementType));
  readonly elementalPacks = computed(() => this.packs().filter(p => !!p.elementType));

  readonly selectedPackCategory = signal<'classic' | 'elemental'>('classic');

  readonly errorMsg = signal('');

  readonly coinPackages = signal<CoinPackage[]>([]);
  readonly coinPackagesLoading = signal(true);
  readonly buyingPackageId = signal<string | null>(null);
  readonly confirmingPayment = signal(false);
  readonly paymentStatus = signal<'success' | 'pending' | 'failure' | 'cancelled' | null>(null);

  readonly paymentHistory = signal<PaymentHistory[]>([]);
  readonly historyLoading = signal(true);
  readonly historyPage = signal<PageResponse<PaymentHistory> | null>(null);
  readonly currentPage = signal(0);
  readonly pageSize = signal(10);

  readonly coinDelta = signal<number | null>(null);

  // Multi-pack opening state
  readonly openingPack = signal<BoosterPack | null>(null);
  readonly openingCards = signal<RevealedCard[]>([]);
  readonly openingPackIndex = signal(0);
  readonly totalPacksToOpen = signal(0);

  // Mode selection for multi-pack opening
  readonly packOpenMode = signal<'all' | 'one-by-one' | null>(null);
  private readonly pendingPackForMode = signal<BoosterPack | null>(null);
  private readonly nextPackPromptPack = signal<BoosterPack | null>(null);

  readonly showModeModal = computed(
    () => this.totalPacksToOpen() > 1 && this.packOpenMode() === null && this.pendingPackForMode() !== null,
  );
  readonly showNextPackPrompt = computed(() => this.nextPackPromptPack() !== null);

  // Quantity modal
  readonly selectedPackForModal = signal<BoosterPack | null>(null);
  readonly purchasingPack = signal(false);
  readonly isOpening = computed(() => this.openingPack() !== null);
  readonly isModalOpen = computed(() => this.selectedPackForModal() !== null);

  ngOnInit() {
    const hasPaymentCallback = !!this.route.snapshot.queryParamMap.get('payment');
    this.loadPacks(hasPaymentCallback);
    this.loadCoinPackages();
    this.loadHistory();
    this.handlePaymentCallback();

    const initialTab = this.route.snapshot.queryParamMap.get('tab') as ShopTabId | null;
    if (initialTab && (['featured', 'packs', 'coins', 'history'] as const).includes(initialTab)) {
      this.activeTab.set(initialTab);
    }
  }

  private loadPacks(skipBalance = false): void {
    this.shopService.getPacks().subscribe({
      next: p => { this.packs.set(p); this.packsLoading.set(false); },
      error: () => { this.packsLoading.set(false); this.errorMsg.set(this.translate.instant('SHOP.ERROR.LOAD_PACKS')); },
    });
    if (!skipBalance) {
      this.shopService.getBalance().subscribe({ error: () => {} });
    }
  }

  private loadCoinPackages(): void {
    this.shopService.getCoinPackages().subscribe({
      next: pkgs => { this.coinPackages.set(pkgs); this.coinPackagesLoading.set(false); },
      error: () => this.coinPackagesLoading.set(false),
    });
  }

  private loadHistory(page = 0, size = 10): void {
    this.historyLoading.set(true);
    this.shopService.getPaymentHistory(page, size).subscribe({
      next: page => {
        this.paymentHistory.set(page.content);
        this.historyPage.set(page);
        this.currentPage.set(page.number);
        this.pageSize.set(page.size);
        this.historyLoading.set(false);
      },
      error: () => this.historyLoading.set(false),
    });
  }

  nextHistoryPage(): void {
    const page = this.historyPage();
    if (page && !page.last) {
      this.loadHistory(page.number + 1, page.size);
    }
  }

  prevHistoryPage(): void {
    const page = this.historyPage();
    if (page && !page.first) {
      this.loadHistory(page.number - 1, page.size);
    }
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
      this.audioService.playSfxWithDuck(this.CASH_REGISTER_SFX);
      const paymentId = this.route.snapshot.queryParamMap.get('payment_id')
        ?? this.route.snapshot.queryParamMap.get('collection_id');
      if (paymentId) {
        this.shopService.confirmPayment(paymentId).subscribe({
          next: () => this.shopService.getBalance().subscribe({ error: () => {} }),
          error: () => {
            this.errorMsg.set(this.translate.instant('SHOP.ERROR.PAYMENT_CREDIT'));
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
        this.audioService.playSfxWithDuck(this.CASH_REGISTER_SFX);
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

  onPackCategoryChange(category: 'classic' | 'elemental'): void {
    this.selectedPackCategory.set(category);
  }

  /** Called from carousel or grid when user clicks BUY */
  onBuyPack(pack: BoosterPack): void {
    this.selectedPackForModal.set(pack);
  }

  /** Modal confirmed with quantity */
  onModalConfirm(quantity: number): void {
    const pack = this.selectedPackForModal();
    if (!pack) return;

    // Keep the modal open with its confirm button spinning until the first
    // pack resolves; openNextPack clears both on success/error.
    this.purchasingPack.set(true);
    this.totalPacksToOpen.set(quantity);
    this.openingPackIndex.set(0);
    this.packOpenMode.set(null);

    if (quantity > 1) {
      this.pendingPackForMode.set(pack);
      // showModeModal becomes true — user picks mode first
    } else {
      this.packOpenMode.set('all');
      this.openNextPack(pack);
    }
  }

  onSelectOpenMode(mode: 'all' | 'one-by-one'): void {
    const pack = this.pendingPackForMode();
    this.pendingPackForMode.set(null);
    if (!pack) return;
    this.packOpenMode.set(mode);
    this.openNextPack(pack);
  }

  onContinueNextPack(): void {
    const pack = this.nextPackPromptPack();
    this.nextPackPromptPack.set(null);
    if (!pack) return;
    this.openingPackIndex.update((i) => i + 1);
    setTimeout(() => this.openNextPack(pack), 300);
  }

  onSkipRemaining(): void {
    this.nextPackPromptPack.set(null);
    this.openingPackIndex.set(0);
    this.totalPacksToOpen.set(0);
    this.packOpenMode.set(null);
  }

  /** Modal cancelled */
  onModalCancel(): void {
    if (this.purchasingPack()) return;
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
        this.collectionService.invalidateAll();
        this.coinDelta.set(-pack.priceCoins);
        setTimeout(() => this.coinDelta.set(null), 1400);
        this.openingPack.set(pack);
        this.openingCards.set(result.cards.map(cardToRevealed));
        this.openingPackIndex.set(index);
        // First pack opened: dismiss the (spinning) quantity modal.
        this.selectedPackForModal.set(null);
        this.purchasingPack.set(false);
      },
      error: (err) => {
        const msg = err?.error?.message ?? err?.message ?? this.translate.instant('SHOP.ERROR.OPEN_PACK');
        this.errorMsg.set(msg);
        this.openingPack.set(null);
        this.selectedPackForModal.set(null);
        this.purchasingPack.set(false);
      },
    });
  }

  /** User closed the overlay after viewing a pack */
  onCloseOverlay(): void {
    const pack = this.openingPack();
    this.openingPack.set(null);

    if (pack && this.openingPackIndex() + 1 < this.totalPacksToOpen()) {
      const mode = this.packOpenMode();
      if (mode === 'all') {
        // Continue automatically
        this.openingPackIndex.update((i) => i + 1);
        setTimeout(() => this.openNextPack(pack), 300);
      } else {
        // one-by-one: ask user before opening next pack
        this.nextPackPromptPack.set(pack);
      }
    } else {
      // All done
      this.openingPackIndex.set(0);
      this.totalPacksToOpen.set(0);
      this.packOpenMode.set(null);
    }
  }

  onGoToCollection(): void {
    this.openingPack.set(null);
    this.openingPackIndex.set(0);
    this.totalPacksToOpen.set(0);
    this.router.navigate(['/launcher/collection']);
  }

  onBuyCoins(pkg: CoinPackage): void {
    if (this.buyingPackageId()) return;
    this.buyingPackageId.set(pkg.id);
    this.errorMsg.set('');

    // Abrir la pestaña en blanco de forma síncrona (dentro del handler del click)
    // para evitar que el bloqueador de popups del browser la bloquee.
    // Si se llama window.open dentro del callback async del HTTP, los browsers modernos
    // lo bloquean silenciosamente para usuarios que no tienen excepción guardada.
    const mpTab = window.open('', '_blank');

    this.shopService.createPreference(pkg.id).pipe(take(1)).subscribe({
      next: ({ checkoutUrl, localPaymentId }) => {
        if (!checkoutUrl) {
          this.errorMsg.set(this.translate.instant('SHOP.ERROR.MERCADO_PAGO'));
          this.buyingPackageId.set(null);
          mpTab?.close();
          return;
        }
        // Navegar la pestaña ya abierta a la URL de checkout
        mpTab?.location && (mpTab.location.href = checkoutUrl);
        this.confirmingPayment.set(true);
        this.startPaymentPolling(localPaymentId, mpTab);
      },
      error: (err) => {
        mpTab?.close();
        const detail = err?.error?.message ?? err?.message;
        this.errorMsg.set(detail ? this.translate.instant('SHOP.ERROR.INIT_FAIL_DETAIL', {detail}) : this.translate.instant('SHOP.ERROR.INIT_FAIL'));
        this.buyingPackageId.set(null);
      },
    });
  }

  private startPaymentPolling(localPaymentId: number, mpTab: Window | null): void {
    const stopPoll$ = new Subject<void>();
    const MAX_ATTEMPTS = 40;
    let attempts = 0;
    let paymentConfirmed = false;

    const timeoutId = setTimeout(() => {
      stopPoll$.next();
      this.confirmingPayment.set(false);
      this.buyingPackageId.set(null);
      this.errorMsg.set(this.translate.instant('SHOP.ERROR.TIMEOUT'));
    }, 120000);

    if (mpTab) {
      interval(500).pipe(
        takeUntil(stopPoll$),
        takeUntil(this.destroy$),
        filter(() => mpTab.closed),
        take(1)
      ).subscribe(() => {
        if (!paymentConfirmed) {
          clearTimeout(timeoutId);
          stopPoll$.next();
          this.confirmingPayment.set(false);
          this.buyingPackageId.set(null);
          this.paymentStatus.set('cancelled');
          setTimeout(() => this.paymentStatus.set(null), 8000);
        }
      });
    }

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
        paymentConfirmed = confirmed;
        clearTimeout(timeoutId);
        stopPoll$.next();
        this.confirmingPayment.set(false);
        this.buyingPackageId.set(null);
        if (confirmed) {
          this.paymentStatus.set('success');
          this.audioService.playSfxWithDuck(this.CASH_REGISTER_SFX);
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
