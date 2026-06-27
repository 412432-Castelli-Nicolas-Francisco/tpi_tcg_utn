import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { Subject, catchError, debounceTime, exhaustMap, filter, fromEvent, interval, map, of, take, takeUntil } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { ShopService } from '../../../shared/services/shop.service';
import { CollectionService } from '../../../shared/services/collection.service';
import { AudioService } from '../../../shared/services/audio.service';
import { BoosterPack, CoinPackage, PageResponse, PaymentHistory } from '../../../shared/models/shop.models';
import { Card } from '../../../shared/models/card.models';
import { ShopThemeService, PackTheme } from '../services/shop-theme.service';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { ShopTabsComponent, ShopTabId } from '../components/shop-tabs/shop-tabs.component';
import { PackCarouselComponent } from '../components/pack-carousel/pack-carousel.component';
import { ClassicPackShelfComponent } from '../components/classic-pack-shelf/classic-pack-shelf.component';
import { ElementalPackGridComponent } from '../components/elemental-pack-grid/elemental-pack-grid.component';
import { CoinPackageGridComponent } from '../components/coin-package-grid/coin-package-grid.component';
import { PurchaseHistoryComponent } from '../components/purchase-history/purchase-history.component';
import { PackOpeningOverlayComponent } from '../components/pack-opening-overlay/pack-opening-overlay.component';
import { QuantitySelectorModalComponent } from '../components/quantity-selector-modal/quantity-selector-modal.component';

interface RevealedCard {
  id: string; name: string; emoji: string; type: string; typeIcon: string;
  rarity: string; hp: string | number; isNew: boolean; imageUrl: string;
}

interface OpeningBatchItem {
  pack: BoosterPack;
  theme: PackTheme;
  cards: RevealedCard[];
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

  private readonly CASH_REGISTER_SFX = '/audio/compra_mercado_pago.mp3';
  /** Música de fondo propia de la secuencia de apertura de sobres. */
  private readonly OPENING_THEME = '/audio/bg_music/bg_music_opening_pack.mp3';
  /** Tema de la tienda, a restaurar cuando se cierra el overlay de apertura. */
  private readonly SHOP_THEME = '/audio/shop-theme.mp3';
  private readonly MUSIC_FADE_MS = 400;

  readonly activeTab = signal<ShopTabId>('featured');
  readonly packs = signal<BoosterPack[]>([]);
  readonly packsLoading = signal(true);
  readonly balance = computed(() => this.shopService.balance());

  readonly classicPacks = computed(() => this.packs().filter(p => !p.elementType));
  readonly elementalPacks = computed(() => this.packs().filter(p => !!p.elementType && p.elementType !== 'Colorless'));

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
  readonly pageSize = signal(this.calcPageSize(window.innerHeight));

  // Multi-pack opening: todos los sobres comprados se abren al confirmar y se
  // pasan como batch al overlay, que maneja selector → apertura → summary total.
  readonly openingBatch = signal<OpeningBatchItem[]>([]);

  // Quantity modal
  readonly selectedPackForModal = signal<BoosterPack | null>(null);
  readonly purchasingPack = signal(false);
  readonly isOpening = computed(() => this.openingBatch().length > 0);
  readonly isModalOpen = computed(() => this.selectedPackForModal() !== null);

  private calcPageSize(vh: number): number {
    const reserved = 200;
    const rowHeight = 62;
    return Math.max(3, Math.floor((vh - reserved) / rowHeight));
  }

  ngOnInit() {
    const hasPaymentCallback = !!this.route.snapshot.queryParamMap.get('payment');
    this.loadPacks(hasPaymentCallback);
    this.loadCoinPackages();
    this.loadHistory(0, this.pageSize());
    this.handlePaymentCallback();

    fromEvent(window, 'resize').pipe(
      debounceTime(300),
      takeUntil(this.destroy$),
    ).subscribe(() => {
      const newSize = this.calcPageSize(window.innerHeight);
      if (newSize !== this.pageSize()) {
        this.pageSize.set(newSize);
        this.currentPage.set(0);
        this.loadHistory(0, newSize);
      }
    });

    this.route.queryParamMap.pipe(takeUntil(this.destroy$)).subscribe(params => {
      const tab = params.get('tab') as ShopTabId | null;
      if (tab && (['featured', 'packs', 'coins', 'history'] as const).includes(tab)) {
        this.activeTab.set(tab);
      }
    });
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

  private loadHistory(page = 0, size = this.pageSize()): void {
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

  /** Called from carousel or grid when user clicks BUY */
  onBuyPack(pack: BoosterPack): void {
    this.selectedPackForModal.set(pack);
  }

  /** Modal confirmed with quantity: compra N sobres en una sola transacción y arma el batch. */
  onModalConfirm(quantity: number): void {
    const pack = this.selectedPackForModal();
    if (!pack) return;

    this.purchasingPack.set(true);
    this.errorMsg.set('');

    const index = this.packs().findIndex(p => p.id === pack.id);
    const theme = this.themeService.getTheme(pack, index);

    this.shopService.openPacks(pack.id, quantity).pipe(takeUntil(this.destroy$)).subscribe({
      next: (results) => {
        this.collectionService.invalidateAll();
        const batch: OpeningBatchItem[] = results.map(r => ({
          pack,
          theme,
          cards: r.cards.map(cardToRevealed),
        }));
        this.openingBatch.set(batch);
        // Arranca el tema de la secuencia de apertura (crossfade desde el de la tienda).
        this.audioService.playMusic(this.OPENING_THEME, true, this.MUSIC_FADE_MS, this.MUSIC_FADE_MS);
        this.selectedPackForModal.set(null);
        this.purchasingPack.set(false);
      },
      error: (err) => {
        const msg = err?.error?.message ?? err?.message ?? this.translate.instant('SHOP.ERROR.OPEN_PACK');
        this.errorMsg.set(msg);
        this.selectedPackForModal.set(null);
        this.purchasingPack.set(false);
      },
    });
  }

  /** Modal cancelled */
  onModalCancel(): void {
    if (this.purchasingPack()) return;
    this.audioService.playSfx('/audio/cancel_btn_sfx.mp3');
    this.selectedPackForModal.set(null);
  }

  /** Overlay cerrado (desde el summary total). */
  onCloseOverlay(): void {
    this.openingBatch.set([]);
    // Volvemos a la tienda: restauramos su tema (crossfade desde el de apertura).
    this.audioService.playMusic(this.SHOP_THEME, true, this.MUSIC_FADE_MS, this.MUSIC_FADE_MS);
  }

  onGoToCollection(): void {
    this.openingBatch.set([]);
    // No restauramos el tema de la tienda: al navegar a colección, RouteMusicService
    // arranca el bg default y hace el crossfade desde el tema de apertura.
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

  getPackTheme(pack: BoosterPack): ReturnType<typeof this.themeService.getTheme> {
    const index = this.packs().findIndex(p => p.id === pack.id);
    return this.themeService.getTheme(pack, index);
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
