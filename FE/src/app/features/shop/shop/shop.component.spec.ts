import { ComponentFixture, TestBed, fakeAsync, tick, discardPeriodicTasks } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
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
      ['getPacks', 'getCoinPackages', 'getBalance', 'getPaymentHistory', 'createPreference', 'confirmPending', 'confirmPayment'],
      { balance: signal<number | null>(1000), coinDelta: signal<number | null>(null) }
    );

    shopSpy.getPacks.and.returnValue(of([]));
    shopSpy.getCoinPackages.and.returnValue(of([]));
    shopSpy.getBalance.and.returnValue(of(1000));
    shopSpy.getPaymentHistory.and.returnValue(of(EMPTY_PAGE as any));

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
          useValue: { snapshot: { queryParamMap: { get: () => null } } },
        },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ShopComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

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
});
