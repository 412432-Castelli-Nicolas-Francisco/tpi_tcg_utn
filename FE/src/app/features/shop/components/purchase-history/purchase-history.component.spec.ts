import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PurchaseHistoryComponent } from './purchase-history.component';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';
import { PaymentHistory } from '../../../../shared/models/shop.models';

describe('PurchaseHistoryComponent', () => {
  let fixture: ComponentFixture<PurchaseHistoryComponent>;
  let component: PurchaseHistoryComponent;
  let ref: ComponentRef<PurchaseHistoryComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PurchaseHistoryComponent],
      providers: [provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(PurchaseHistoryComponent);
    ref = fixture.componentRef;
    ref.setInput('history', [] as PaymentHistory[]);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('loading defaults to false', () => { expect(component.loading()).toBe(false); });
  it('totalElements defaults to 0', () => { expect(component.totalElements()).toBe(0); });
  it('totalPages defaults to 0', () => { expect(component.totalPages()).toBe(0); });
  it('currentPage defaults to 0', () => { expect(component.currentPage()).toBe(0); });
  it('isFirstPage defaults to true', () => { expect(component.isFirstPage()).toBe(true); });
  it('isLastPage defaults to true', () => { expect(component.isLastPage()).toBe(true); });
  it('nextPage output emits', () => {
    let emitted = 0;
    component.nextPage.subscribe(() => emitted++);
    component.nextPage.emit();
    expect(emitted).toBe(1);
  });
  it('prevPage output emits', () => {
    let emitted = 0;
    component.prevPage.subscribe(() => emitted++);
    component.prevPage.emit();
    expect(emitted).toBe(1);
  });

  // ── getStatusKey ──────────────────────────────────────────────────────────

  it('getStatusKey APPROVED', () => { expect(component.getStatusKey('APPROVED')).toContain('APPROVED'); });
  it('getStatusKey PENDING', () => { expect(component.getStatusKey('PENDING')).toContain('PENDING'); });
  it('getStatusKey REJECTED', () => { expect(component.getStatusKey('REJECTED')).toContain('REJECTED'); });
  it('getStatusKey COMPLETED', () => { expect(component.getStatusKey('COMPLETED')).toContain('COMPLETED'); });
  it('getStatusKey unknown falls through', () => { expect(component.getStatusKey('UNKNOWN')).toBe('UNKNOWN'); });
  it('getStatusKey lowercase normalized', () => { expect(component.getStatusKey('approved')).toContain('APPROVED'); });

  // ── getDescriptionLabel ────────────────────────────────────────────────────

  const base: PaymentHistory = {
    id: 1,
    currency: 'COINS',
    amount: 5,
    description: 'some desc',
    status: 'APPROVED',
    createdAt: [2025, 1, 1, 0, 0, 0, 0],
    paymentMethod: 'COINS',
  } as any;

  it('getDescriptionLabel ARS with coins regex match', () => {
    const item = { ...base, currency: 'ARS', description: 'Pack X (500 coins)' };
    const label = component.getDescriptionLabel(item as any);
    expect(typeof label).toBe('string');
  });

  it('getDescriptionLabel ARS no coins regex match', () => {
    const item = { ...base, currency: 'ARS', description: 'Other payment' };
    const label = component.getDescriptionLabel(item as any);
    expect(label).toBe('Other payment');
  });

  it('getDescriptionLabel Opened pack prefix', () => {
    const item = { ...base, description: 'Opened pack: Promo Set' };
    const label = component.getDescriptionLabel(item as any);
    expect(typeof label).toBe('string');
  });

  it('getDescriptionLabel Pack purchase fallback', () => {
    const item = { ...base, description: 'Pack purchase' };
    const label = component.getDescriptionLabel(item as any);
    expect(typeof label).toBe('string');
  });

  it('getDescriptionLabel returns raw description otherwise', () => {
    const item = { ...base, description: 'Custom label' };
    expect(component.getDescriptionLabel(item as any)).toBe('Custom label');
  });

  // ── getStatusClass ────────────────────────────────────────────────────────

  it('getStatusClass approved', () => { expect(component.getStatusClass('approved')).toBe('approved'); });
  it('getStatusClass completed', () => { expect(component.getStatusClass('COMPLETED')).toBe('approved'); });
  it('getStatusClass pending', () => { expect(component.getStatusClass('PENDING')).toBe('pending'); });
  it('getStatusClass rejected returns failed', () => { expect(component.getStatusClass('REJECTED')).toBe('failed'); });

  // ── isFailedStatus ────────────────────────────────────────────────────────

  it('isFailedStatus true for REJECTED', () => { expect(component.isFailedStatus('REJECTED')).toBeTrue(); });
  it('isFailedStatus false for APPROVED', () => { expect(component.isFailedStatus('APPROVED')).toBeFalse(); });
  it('isFailedStatus false for COMPLETED', () => { expect(component.isFailedStatus('COMPLETED')).toBeFalse(); });
  it('isFailedStatus false for PENDING', () => { expect(component.isFailedStatus('PENDING')).toBeFalse(); });

  // ── getTypeIcon ────────────────────────────────────────────────────────────

  it('getTypeIcon ARS returns coin', () => { expect(component.getTypeIcon('ARS')).toBe('coin'); });
  it('getTypeIcon COINS returns pack', () => { expect(component.getTypeIcon('COINS')).toBe('pack'); });
});
