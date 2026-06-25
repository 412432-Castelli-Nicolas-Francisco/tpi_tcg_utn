import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CoinPackageGridComponent } from './coin-package-grid.component';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';
import { CoinPackage } from '../../../../shared/models/shop.models';

const PACKAGES: CoinPackage[] = [
  { id: 'p1', coins: 500, priceArs: 4.99 } as any,
  { id: 'p2', coins: 1200, priceArs: 9.99 } as any,
  { id: 'p3', coins: 2500, priceArs: 19.99 } as any,
];

describe('CoinPackageGridComponent', () => {
  let fixture: ComponentFixture<CoinPackageGridComponent>;
  let component: CoinPackageGridComponent;
  let ref: ComponentRef<CoinPackageGridComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CoinPackageGridComponent],
      providers: [provideTranslateService()],
    }).compileComponents();

    fixture = TestBed.createComponent(CoinPackageGridComponent);
    ref = fixture.componentRef;
    ref.setInput('packages', PACKAGES);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('packages() returns input', () => {
    expect(component.packages().length).toBe(3);
  });

  it('loading defaults to false', () => { expect(component.loading()).toBe(false); });

  it('balance defaults to 0', () => { expect(component.balance()).toBe(0); });

  it('purchasingId defaults to null', () => { expect(component.purchasingId()).toBeNull(); });

  it('basePricePerThousand() returns a formatted string', () => {
    expect(component.basePricePerThousand()).toBeTruthy();
  });

  it('purchase output emits', () => {
    const emitted: CoinPackage[] = [];
    component.purchase.subscribe((v: CoinPackage) => emitted.push(v));
    component.purchase.emit(PACKAGES[0]);
    expect(emitted.length).toBe(1);
  });
});
