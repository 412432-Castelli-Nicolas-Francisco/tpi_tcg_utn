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
});
