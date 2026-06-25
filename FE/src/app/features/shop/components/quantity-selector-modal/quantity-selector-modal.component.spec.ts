import { ComponentFixture, TestBed } from '@angular/core/testing';
import { QuantitySelectorModalComponent } from './quantity-selector-modal.component';
import { ShopThemeService } from '../../services/shop-theme.service';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';
import { BoosterPack } from '../../../../shared/models/shop.models';

const PACK: BoosterPack = {
  id: 1, name: 'Fire Pack', elementType: 'Fire', priceCoins: 100, imageUrl: '',
} as any;

describe('QuantitySelectorModalComponent', () => {
  let fixture: ComponentFixture<QuantitySelectorModalComponent>;
  let component: QuantitySelectorModalComponent;
  let ref: ComponentRef<QuantitySelectorModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [QuantitySelectorModalComponent],
      providers: [
        provideTranslateService(),
        ShopThemeService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(QuantitySelectorModalComponent);
    ref = fixture.componentRef;
    ref.setInput('pack', PACK);
    ref.setInput('balance', 500);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('selectedQuantity starts at 1', () => { expect(component.selectedQuantity()).toBe(1); });
  it('minQuantity is 1', () => { expect(component.minQuantity).toBe(1); });
  it('maxQuantity is 10', () => { expect(component.maxQuantity).toBe(10); });
  it('totalCost() is priceCoins * quantity', () => { expect(component.totalCost()).toBe(100); });
  it('newBalance() is balance - totalCost', () => { expect(component.newBalance()).toBe(400); });
  it('canAfford() is true when balance >= totalCost', () => { expect(component.canAfford()).toBe(true); });

  it('confirm output emits', () => {
    const vals: number[] = [];
    component.confirm.subscribe((v: number) => vals.push(v));
    component.confirm.emit(2);
    expect(vals).toEqual([2]);
  });

  it('cancel output emits', () => {
    let emitted = 0;
    component.cancel.subscribe(() => emitted++);
    component.cancel.emit();
    expect(emitted).toBe(1);
  });
});
