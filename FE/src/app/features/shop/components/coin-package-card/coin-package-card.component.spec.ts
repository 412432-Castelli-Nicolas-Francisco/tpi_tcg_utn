import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CoinPackageCardComponent } from './coin-package-card.component';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';
import { CoinPackage } from '../../../../shared/models/shop.models';

const PKG: CoinPackage = { id: 'p1', name: 'Starter', coins: 500, priceArs: 4.99 };

describe('CoinPackageCardComponent', () => {
  let fixture: ComponentFixture<CoinPackageCardComponent>;
  let component: CoinPackageCardComponent;
  let ref: ComponentRef<CoinPackageCardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CoinPackageCardComponent],
      providers: [provideTranslateService()],
    }).compileComponents();

    fixture = TestBed.createComponent(CoinPackageCardComponent);
    ref = fixture.componentRef;
    ref.setInput('pkg', PKG);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('loading defaults to false', () => { expect(component.loading()).toBe(false); });
  it('featured defaults to false', () => { expect(component.featured()).toBe(false); });
  it('badge defaults to null', () => { expect(component.badge()).toBeNull(); });
  it('pkg() returns the input', () => { expect(component.pkg().id).toBe('p1'); });
  it('totalCoinsWithBonus() equals coins when no bonus', () => {
    expect(component.totalCoinsWithBonus()).toBe(500);
  });
  it('bonusCoins() is 0 when no bonus', () => {
    expect(component.bonusCoins()).toBe(0);
  });
  it('purchase output emits', () => {
    const emitted: CoinPackage[] = [];
    component.purchase.subscribe((v: CoinPackage) => emitted.push(v));
    component.purchase.emit(PKG);
    expect(emitted.length).toBe(1);
  });
});
