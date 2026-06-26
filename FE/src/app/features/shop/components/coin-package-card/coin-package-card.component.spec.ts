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

  // ── ramas adicionales ──────────────────────────────────────────────────────

  it('tier() returns bronze for coins < 5000', () => {
    ref.setInput('pkg', { ...PKG, coins: 500 });
    fixture.detectChanges();
    expect(component.tier()).toBe('bronze');
  });

  it('tier() returns silver for coins >= 5000', () => {
    ref.setInput('pkg', { ...PKG, coins: 5000 });
    fixture.detectChanges();
    expect(component.tier()).toBe('silver');
  });

  it('tier() returns platinum for coins >= 25000', () => {
    ref.setInput('pkg', { ...PKG, coins: 25000 });
    fixture.detectChanges();
    expect(component.tier()).toBe('platinum');
  });

  it('extraPercent() returns 10 for >= 12500', () => {
    ref.setInput('pkg', { ...PKG, coins: 12500 });
    fixture.detectChanges();
    expect(component.extraPercent()).toBe(10);
  });

  it('extraPercent() returns 20 for >= 25000', () => {
    ref.setInput('pkg', { ...PKG, coins: 25000 });
    fixture.detectChanges();
    expect(component.extraPercent()).toBe(20);
  });

  it('extraPercent() returns 30 for >= 50000', () => {
    ref.setInput('pkg', { ...PKG, coins: 50000 });
    fixture.detectChanges();
    expect(component.extraPercent()).toBe(30);
  });

  it('totalCoinsWithBonus() applies bonus correctly', () => {
    ref.setInput('pkg', { ...PKG, coins: 50000 });
    fixture.detectChanges();
    expect(component.totalCoinsWithBonus()).toBe(Math.round(50000 * 1.30));
  });

  it('bonusCoins() returns bonus coins when pct is set', () => {
    ref.setInput('pkg', { ...PKG, coins: 50000 });
    fixture.detectChanges();
    expect(component.bonusCoins()).toBe(Math.round(50000 * 0.30));
  });

  it('tierColorLight returns gold for platinum', () => {
    ref.setInput('pkg', { ...PKG, coins: 25000 });
    fixture.detectChanges();
    expect(component.tierColorLight()).toBe('#e8c547');
  });

  it('tierColorLight returns light for silver', () => {
    ref.setInput('pkg', { ...PKG, coins: 5000 });
    fixture.detectChanges();
    expect(component.tierColorLight()).toBe('#e0e0e0');
  });

  it('tierColorDark returns purple for platinum', () => {
    ref.setInput('pkg', { ...PKG, coins: 25000 });
    fixture.detectChanges();
    expect(component.tierColorDark()).toBe('#7c3aed');
  });

  it('tierColorDark returns gray for silver', () => {
    ref.setInput('pkg', { ...PKG, coins: 5000 });
    fixture.detectChanges();
    expect(component.tierColorDark()).toBe('#808080');
  });

  it('tierColorDark returns brown for bronze', () => {
    expect(component.tierColorDark()).toBe('#8b4513');
  });

  it('tierStrokeColor returns amber for platinum', () => {
    ref.setInput('pkg', { ...PKG, coins: 25000 });
    fixture.detectChanges();
    expect(component.tierStrokeColor()).toContain('232,197,71');
  });

  it('tierStrokeColor returns silver for silver', () => {
    ref.setInput('pkg', { ...PKG, coins: 5000 });
    fixture.detectChanges();
    expect(component.tierStrokeColor()).toContain('192,192,192');
  });

  it('savingsPercent returns null when basePricePerThousand is null', () => {
    expect(component.savingsPercent()).toBeNull();
  });

  it('savingsPercent returns null when mine >= base', () => {
    ref.setInput('basePricePerThousand', '5.00');
    fixture.detectChanges();
    // pricePerThousand of 500 coins at 4.99 = 4.99/(500/1000) = 9.98, mine > base
    expect(component.savingsPercent()).toBeNull();
  });

  it('savingsPercent returns percent when mine < base', () => {
    // Use large coin package to get low pricePerThousand
    ref.setInput('pkg', { ...PKG, coins: 50000, priceArs: 50 });
    ref.setInput('basePricePerThousand', '10.00'); // higher base
    fixture.detectChanges();
    const result = component.savingsPercent();
    expect(result).not.toBeNull();
    expect(result!).toBeGreaterThan(0);
  });

  it('onPurchase() emits when not loading', () => {
    const emitted: CoinPackage[] = [];
    component.purchase.subscribe((v: CoinPackage) => emitted.push(v));
    component.onPurchase();
    expect(emitted.length).toBe(1);
  });

  it('onPurchase() does not emit when loading', () => {
    ref.setInput('loading', true);
    const emitted: CoinPackage[] = [];
    component.purchase.subscribe((v: CoinPackage) => emitted.push(v));
    component.onPurchase();
    expect(emitted.length).toBe(0);
  });
});
