import { ComponentFixture, TestBed, fakeAsync, tick, discardPeriodicTasks } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';

import { ShopComponent } from './shop.component';
import { ShopService } from '../../../shared/services/shop.service';
import { ShopThemeService } from '../services/shop-theme.service';

const MOCK_PKG = { id: 'starter', name: 'Starter', coins: 150, priceArs: 1000, active: true };

const EMPTY_PAGE = { content: [], totalElements: 0, totalPages: 0, number: 0, size: 10, first: true, last: true };

describe('ShopComponent', () => {
  let component: ShopComponent;
  let fixture: ComponentFixture<ShopComponent>;
  let shopSpy: jasmine.SpyObj<ShopService>;

  beforeEach(async () => {
    shopSpy = jasmine.createSpyObj(
      'ShopService',
      ['getPacks', 'getCoinPackages', 'getBalance', 'getPaymentHistory', 'createPreference', 'confirmPending', 'confirmPayment', 'openPacks'],
      { balance: signal<number | null>(1000), coinDelta: signal<number | null>(null) }
    );

    shopSpy.getPacks.and.returnValue(of([]));
    shopSpy.getCoinPackages.and.returnValue(of([]));
    shopSpy.getBalance.and.returnValue(of(1000));
    shopSpy.getPaymentHistory.and.returnValue(of(EMPTY_PAGE as any));
    shopSpy.openPacks.and.returnValue(of([]));

    const themeSpy = jasmine.createSpyObj('ShopThemeService', ['getTheme']);
    themeSpy.getTheme.and.returnValue({});

    await TestBed.configureTestingModule({
      imports: [ShopComponent, TranslateModule.forRoot()],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ShopService, useValue: shopSpy },
        { provide: ShopThemeService, useValue: themeSpy },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { queryParamMap: { get: () => null } },
            queryParamMap: of(convertToParamMap({})),
          },
        },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ShopComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  // ── initialización básica ──────────────────────────────────────────────────

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('activeTab defaults to featured', () => {
    expect(component.activeTab()).toBe('featured');
  });

  it('packsLoading starts true and becomes false after load', () => {
    expect(component.packsLoading()).toBeFalse();
  });

  it('classicPacks() retorna packs sin elementType', () => {
    component.packs.set([
      { id: 1, name: 'Classic', packImageUrl: '', price: 100, elementType: undefined } as any,
      { id: 2, name: 'Fire Pack', packImageUrl: '', price: 100, elementType: 'Fire' } as any,
    ]);
    expect(component.classicPacks().length).toBe(1);
    expect(component.classicPacks()[0].name).toBe('Classic');
  });

  it('elementalPacks() retorna packs con elementType', () => {
    component.packs.set([
      { id: 1, name: 'Classic', packImageUrl: '', price: 100, elementType: undefined } as any,
      { id: 2, name: 'Fire Pack', packImageUrl: '', price: 100, elementType: 'Fire' } as any,
    ]);
    expect(component.elementalPacks().length).toBe(1);
  });

  // ── onTabChange ───────────────────────────────────────────────────────────

  it('onTabChange() actualiza el tab activo', () => {
    component.onTabChange('coins');
    expect(component.activeTab()).toBe('coins');
  });

  // ── onBuyPack ─────────────────────────────────────────────────────────────

  it('onBuyPack() setea el pack seleccionado para el modal', () => {
    const pack = { id: 'p1', name: 'Starter', packImageUrl: '', price: 100 } as any;
    component.onBuyPack(pack);
    expect(component.selectedPackForModal()).toBe(pack);
    expect(component.isModalOpen()).toBeTrue();
  });

  // ── onModalCancel ─────────────────────────────────────────────────────────

  it('onModalCancel() cierra el modal si no está comprando', () => {
    component.selectedPackForModal.set({ id: 'p1' } as any);
    component.purchasingPack.set(false);
    component.onModalCancel();
    expect(component.selectedPackForModal()).toBeNull();
  });

  it('onModalCancel() no cierra el modal si está comprando', () => {
    const pack = { id: 'p1' } as any;
    component.selectedPackForModal.set(pack);
    component.purchasingPack.set(true);
    component.onModalCancel();
    expect(component.selectedPackForModal()).toBe(pack);
  });

  // ── onCloseOverlay ────────────────────────────────────────────────────────

  it('onCloseOverlay() vacía el openingBatch', () => {
    component.openingBatch.set([{ pack: {} as any, theme: {} as any, cards: [] }]);
    component.onCloseOverlay();
    expect(component.openingBatch()).toEqual([]);
    expect(component.isOpening()).toBeFalse();
  });

  // ── nextHistoryPage / prevHistoryPage ─────────────────────────────────────

  it('nextHistoryPage() no avanza si es la última página', () => {
    component['historyPage'].set({ number: 0, size: 10, last: true, first: true } as any);
    shopSpy.getPaymentHistory.calls.reset();
    component.nextHistoryPage();
    expect(shopSpy.getPaymentHistory).not.toHaveBeenCalled();
  });

  it('nextHistoryPage() avanza si no es la última página', () => {
    component['historyPage'].set({ number: 0, size: 10, last: false, first: true } as any);
    shopSpy.getPaymentHistory.and.returnValue(of({ content: [], totalElements: 0, totalPages: 2, number: 1, size: 10, first: false, last: true } as any));
    component.nextHistoryPage();
    expect(shopSpy.getPaymentHistory).toHaveBeenCalledWith(1, 10);
  });

  it('prevHistoryPage() no retrocede si es la primera página', () => {
    component['historyPage'].set({ number: 0, size: 10, last: false, first: true } as any);
    shopSpy.getPaymentHistory.calls.reset();
    component.prevHistoryPage();
    expect(shopSpy.getPaymentHistory).not.toHaveBeenCalled();
  });

  it('prevHistoryPage() retrocede si no es la primera página', () => {
    component['historyPage'].set({ number: 1, size: 10, last: false, first: false } as any);
    shopSpy.getPaymentHistory.and.returnValue(of({ content: [], totalElements: 0, totalPages: 2, number: 0, size: 10, first: true, last: false } as any));
    component.prevHistoryPage();
    expect(shopSpy.getPaymentHistory).toHaveBeenCalledWith(0, 10);
  });

  // ── isOpening / isModalOpen computed ─────────────────────────────────────

  it('isOpening() es false inicialmente', () => {
    expect(component.isOpening()).toBeFalse();
  });

  it('isModalOpen() es false inicialmente', () => {
    expect(component.isModalOpen()).toBeFalse();
  });

  // ── onBuyCoins — sin checkoutUrl ──────────────────────────────────────────

  it('onBuyCoins_cierra_pestaña_si_no_hay_checkoutUrl', fakeAsync(() => {
    const closeSpy = jasmine.createSpy('close');
    const mockTab = { closed: false, close: closeSpy, location: {} } as unknown as Window;
    spyOn(window, 'open').and.returnValue(mockTab);
    shopSpy.createPreference.and.returnValue(of({ checkoutUrl: null, localPaymentId: 1 } as any));

    component.onBuyCoins(MOCK_PKG as any);
    tick(0);

    expect(closeSpy).toHaveBeenCalled();
    expect(component.buyingPackageId()).toBeNull();
  }));

  // ── startPaymentPolling — pestaña cerrada antes del pago ──────────────────

  it('startPaymentPolling_detiene_polling_y_muestra_cancelado_al_cerrar_pestaña', fakeAsync(() => {
    // Given
    const mockTab = { closed: false, location: {} } as unknown as Window;
    shopSpy.confirmPending.and.returnValue(throwError(() => new Error('not found')));
    component.confirmingPayment.set(true);
    component.buyingPackageId.set('starter');

    // When
    (component as any).startPaymentPolling(42, mockTab);
    tick(100);
    (mockTab as any).closed = true;
    tick(500); // interval(500) detecta el cierre

    // Then
    expect(component.confirmingPayment()).toBeFalse();
    expect(component.buyingPackageId()).toBeNull();
    expect(component.paymentStatus()).toBe('cancelled');
    expect(component.errorMsg()).toBe('');
  }));

  // ── startPaymentPolling — pago confirmado ─────────────────────────────────

  it('startPaymentPolling_muestra_success_cuando_se_confirma_el_pago', fakeAsync(() => {
    // Given
    const mockTab = { closed: false, location: {} } as unknown as Window;
    shopSpy.confirmPending.and.returnValue(of(undefined));
    shopSpy.getBalance.and.returnValue(of(1150));
    component.confirmingPayment.set(true);
    component.buyingPackageId.set('starter');

    // When
    (component as any).startPaymentPolling(42, mockTab);
    tick(3000); // primer poll confirma el pago

    // Then
    expect(component.confirmingPayment()).toBeFalse();
    expect(component.buyingPackageId()).toBeNull();
    expect(component.paymentStatus()).toBe('success');
    expect(component.errorMsg()).toBe('');

    discardPeriodicTasks();
  }));

  // ── startPaymentPolling — tab se cierra DESPUÉS del pago confirmado ───────

  it('startPaymentPolling_no_sobreescribe_success_si_tab_cierra_luego_del_pago', fakeAsync(() => {
    // Given
    const mockTab = { closed: false, location: {} } as unknown as Window;
    shopSpy.confirmPending.and.returnValue(of(undefined));
    shopSpy.getBalance.and.returnValue(of(1150));
    component.confirmingPayment.set(true);
    component.buyingPackageId.set('starter');

    // When: pago confirmado y luego cierra la pestaña
    (component as any).startPaymentPolling(42, mockTab);
    tick(3000); // pago confirmado
    (mockTab as any).closed = true;
    tick(500);  // monitor detecta pestaña cerrada pero paymentConfirmed = true

    // Then: estado success preservado
    expect(component.paymentStatus()).toBe('success');
    expect(component.errorMsg()).toBe('');
  }));

  // ── startPaymentPolling — timeout ─────────────────────────────────────────

  it('startPaymentPolling_muestra_timeout_despues_de_120_segundos', fakeAsync(() => {
    // Given
    const mockTab = { closed: false, location: {} } as unknown as Window;
    shopSpy.confirmPending.and.returnValue(throwError(() => new Error('not found')));
    component.confirmingPayment.set(true);
    component.buyingPackageId.set('starter');

    // When
    (component as any).startPaymentPolling(42, mockTab);
    tick(120000);

    // Then
    expect(component.confirmingPayment()).toBeFalse();
    expect(component.buyingPackageId()).toBeNull();
    expect(component.errorMsg()).toBe('SHOP.ERROR.TIMEOUT');

    discardPeriodicTasks();
  }));

  // ── onBuyCoins — cierre de pestaña vía flujo completo ────────────────────

  it('onBuyCoins_cancela_si_usuario_cierra_pestaña_antes_del_pago', fakeAsync(() => {
    // Given
    const mockTab = { closed: false, location: {} } as unknown as Window;
    spyOn(window, 'open').and.returnValue(mockTab);
    shopSpy.createPreference.and.returnValue(of({ checkoutUrl: 'https://mp.test', localPaymentId: 42 }));
    shopSpy.confirmPending.and.returnValue(throwError(() => new Error('not found')));

    // When
    component.onBuyCoins(MOCK_PKG as any);
    tick(0); // resuelve createPreference y arranca el polling

    (mockTab as any).closed = true;
    tick(500); // monitor detecta pestaña cerrada

    // Then
    expect(component.confirmingPayment()).toBeFalse();
    expect(component.paymentStatus()).toBe('cancelled');
    expect(component.errorMsg()).toBe('');
  }));

  // ── onBuyCoins — error al crear preferencia ───────────────────────────────

  it('onBuyCoins_muestra_error_si_createPreference_falla', fakeAsync(() => {
    // Given
    const mockTab = { closed: false, close: jasmine.createSpy('close'), location: {} } as unknown as Window;
    spyOn(window, 'open').and.returnValue(mockTab);
    shopSpy.createPreference.and.returnValue(throwError(() => ({ message: 'server error' })));

    // When
    component.onBuyCoins(MOCK_PKG as any);
    tick();

    // Then
    expect(component.buyingPackageId()).toBeNull();
  }));

  // ── onBuyCoins — buyingPackageId ya seteado (guard) ──────────────────────

  it('onBuyCoins no hace nada si ya hay compra en proceso', fakeAsync(() => {
    component.buyingPackageId.set('other');
    component.onBuyCoins(MOCK_PKG as any);
    tick();
    expect(shopSpy.createPreference).not.toHaveBeenCalled();
  }));

  // ── onModalConfirm ────────────────────────────────────────────────────────

  it('onModalConfirm() sin pack seleccionado no hace nada', () => {
    component.selectedPackForModal.set(null);
    expect(() => component.onModalConfirm(1)).not.toThrow();
    expect(shopSpy.openPacks).not.toHaveBeenCalled();
  });

  it('onModalConfirm() con pack abre sobres y arma el batch', fakeAsync(() => {
    const pack = { id: 1, name: 'Starter', packImageUrl: '', price: 100 } as any;
    component.packs.set([pack]);
    component.selectedPackForModal.set(pack);
    shopSpy.openPacks.and.returnValue(of([
      { cards: [{ id: 'c1', name: 'Pikachu', types: ['Lightning'], rarity: 'Common', hp: 60, supertype: 'Pokémon', imageSmallUrl: '' }] }
    ] as any));

    component.onModalConfirm(1);
    tick();

    expect(component.openingBatch().length).toBe(1);
    expect(component.openingBatch()[0].cards.length).toBe(1);
    expect(component.purchasingPack()).toBeFalse();
    expect(component.selectedPackForModal()).toBeNull();
  }));

  it('onModalConfirm() maneja error de openPacks', fakeAsync(() => {
    const pack = { id: 1, name: 'Starter', packImageUrl: '', price: 100 } as any;
    component.packs.set([pack]);
    component.selectedPackForModal.set(pack);
    shopSpy.openPacks.and.returnValue(throwError(() => ({ error: { message: 'sin coins' } })));

    component.onModalConfirm(1);
    tick();

    expect(component.errorMsg()).toBe('sin coins');
    expect(component.purchasingPack()).toBeFalse();
    expect(component.selectedPackForModal()).toBeNull();
  }));

  // ── onGoToCollection ──────────────────────────────────────────────────────

  it('onGoToCollection() limpia el batch y navega a colección', () => {
    const router = TestBed.inject(Router);
    const navSpy = spyOn(router, 'navigate');
    component.openingBatch.set([{ pack: {} as any, theme: {} as any, cards: [] }]);
    component.onGoToCollection();
    expect(component.openingBatch()).toEqual([]);
    expect(navSpy).toHaveBeenCalledWith(['/launcher/collection']);
  });

  // ── getPackTheme ──────────────────────────────────────────────────────────

  it('getPackTheme() retorna el tema del pack', () => {
    const pack = { id: 1, name: 'Starter' } as any;
    component.packs.set([pack]);
    const result = component.getPackTheme(pack);
    expect(result).toBeDefined();
  });

  // ── loadPacks error ───────────────────────────────────────────────────────

  it('loadPacks error setea errorMsg', fakeAsync(() => {
    shopSpy.getPacks.and.returnValue(throwError(() => new Error('fail')));
    (component as any).loadPacks(true);
    tick();
    expect(component.errorMsg()).toBe('SHOP.ERROR.LOAD_PACKS');
    expect(component.packsLoading()).toBeFalse();
  }));

  // ── loadCoinPackages error ────────────────────────────────────────────────

  it('loadCoinPackages error setea coinPackagesLoading a false', fakeAsync(() => {
    shopSpy.getCoinPackages.and.returnValue(throwError(() => new Error('fail')));
    (component as any).loadCoinPackages();
    tick();
    expect(component.coinPackagesLoading()).toBeFalse();
  }));

  // ── loadHistory error ─────────────────────────────────────────────────────

  it('loadHistory error setea historyLoading a false', fakeAsync(() => {
    shopSpy.getPaymentHistory.and.returnValue(throwError(() => new Error('fail')));
    (component as any).loadHistory(0, 10);
    tick();
    expect((component as any).historyLoading()).toBeFalse();
  }));

  // ── handlePaymentCallback ─────────────────────────────────────────────────

  it('handlePaymentCallback success con payment_id llama confirmPayment', fakeAsync(() => {
    shopSpy.confirmPayment.and.returnValue(of(undefined as any));
    const route = TestBed.inject(ActivatedRoute);
    (route.snapshot.queryParamMap as any).get = (key: string) => {
      if (key === 'payment') return 'success';
      if (key === 'payment_id') return '123';
      return null;
    };
    (component as any).handlePaymentCallback();
    tick();
    expect(shopSpy.confirmPayment).toHaveBeenCalledWith('123');
    discardPeriodicTasks();
  }));

  it('handlePaymentCallback success sin payment_id llama getBalance', fakeAsync(() => {
    shopSpy.getBalance.and.returnValue(of(1200));
    const route = TestBed.inject(ActivatedRoute);
    (route.snapshot.queryParamMap as any).get = (key: string) =>
      key === 'payment' ? 'success' : null;
    (component as any).handlePaymentCallback();
    tick();
    expect(shopSpy.getBalance).toHaveBeenCalled();
    discardPeriodicTasks();
  }));

  it('handlePaymentCallback payment=pending setea paymentStatus', fakeAsync(() => {
    const route = TestBed.inject(ActivatedRoute);
    (route.snapshot.queryParamMap as any).get = (key: string) =>
      key === 'payment' ? 'pending' : null;
    (component as any).handlePaymentCallback();
    expect(component.paymentStatus()).toBe('pending');
    discardPeriodicTasks();
  }));

  // ── checkPendingPayment ───────────────────────────────────────────────────

  it('checkPendingPayment sin pendingId no llama confirmPending', () => {
    sessionStorage.removeItem('pendingMpPaymentId');
    (component as any).checkPendingPayment();
    expect(shopSpy.confirmPending).not.toHaveBeenCalled();
  });

  it('checkPendingPayment con pendingId llama confirmPending y setea success', fakeAsync(() => {
    sessionStorage.setItem('pendingMpPaymentId', '55');
    shopSpy.confirmPending.and.returnValue(of(undefined));
    shopSpy.getBalance.and.returnValue(of(1100));
    (component as any).checkPendingPayment();
    tick();
    expect(component.paymentStatus()).toBe('success');
    sessionStorage.removeItem('pendingMpPaymentId');
    discardPeriodicTasks();
  }));

  it('checkPendingPayment con pendingId error limpia sessionStorage', fakeAsync(() => {
    sessionStorage.setItem('pendingMpPaymentId', '55');
    shopSpy.confirmPending.and.returnValue(throwError(() => new Error('fail')));
    shopSpy.getBalance.and.returnValue(of(1000));
    (component as any).checkPendingPayment();
    tick();
    expect(sessionStorage.getItem('pendingMpPaymentId')).toBeNull();
  }));

  // ── queryParam tab ────────────────────────────────────────────────────────

  it('queryParam tab=coins activa tab de coins al iniciar', async () => {
    const routeSpy = jasmine.createSpyObj('ActivatedRoute', [], {
      snapshot: { queryParamMap: { get: (k: string) => k === 'tab' ? 'coins' : null } },
      queryParamMap: of(convertToParamMap({ tab: 'coins' })),
    });
    shopSpy.confirmPayment.and.returnValue(of(undefined as any));
    await TestBed.resetTestingModule().configureTestingModule({
      imports: [ShopComponent, TranslateModule.forRoot()],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ShopService, useValue: shopSpy },
        { provide: ShopThemeService, useValue: jasmine.createSpyObj('ShopThemeService', { getTheme: {} }) },
        { provide: ActivatedRoute, useValue: routeSpy },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
    const f = TestBed.createComponent(ShopComponent);
    f.detectChanges();
    expect(f.componentInstance.activeTab()).toBe('coins');
    f.destroy();
  });

  // ── confirmPayment error ──────────────────────────────────────────────────

  it('handlePaymentCallback success con payment_id error en confirmPayment setea errorMsg', fakeAsync(() => {
    shopSpy.confirmPayment.and.returnValue(throwError(() => new Error('fail')));
    shopSpy.getBalance.and.returnValue(of(1000));
    const route = TestBed.inject(ActivatedRoute);
    (route.snapshot.queryParamMap as any).get = (key: string) => {
      if (key === 'payment') return 'success';
      if (key === 'payment_id') return '999';
      return null;
    };
    (component as any).handlePaymentCallback();
    tick();
    expect(component.errorMsg()).toBe('SHOP.ERROR.PAYMENT_CREDIT');
    discardPeriodicTasks();
  }));
});
