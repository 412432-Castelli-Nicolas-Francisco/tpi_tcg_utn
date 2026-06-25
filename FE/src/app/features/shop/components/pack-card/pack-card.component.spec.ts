import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PackCardComponent } from './pack-card.component';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';
import { PackTheme } from '../../services/shop-theme.service';
import { BoosterPack } from '../../../../shared/models/shop.models';

const THEME: PackTheme = {
  bg: 'rgba(239,68,68,0.12)',
  hot: false,
  emoji: '🔥',
  themeColor: '#ef4444',
  packColors: { c1: '#3b0f0f', c2: '#1a0000', border: 'rgba(239,68,68,0.7)', glow: 'rgba(239,68,68,0.5)' },
};

const PACK: BoosterPack = {
  id: 1,
  name: 'Fire Pack',
  elementType: 'Fire',
  priceCoins: 100,
  imageUrl: '/img/fire.png',
} as any;

describe('PackCardComponent', () => {
  let fixture: ComponentFixture<PackCardComponent>;
  let component: PackCardComponent;
  let ref: ComponentRef<PackCardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PackCardComponent],
      providers: [provideTranslateService()],
    }).compileComponents();

    fixture = TestBed.createComponent(PackCardComponent);
    ref = fixture.componentRef;
    ref.setInput('pack', PACK);
    ref.setInput('theme', THEME);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('disabled defaults to false', () => { expect(component.disabled()).toBe(false); });
  it('compact defaults to false', () => { expect(component.compact()).toBe(false); });
  it('large defaults to false', () => { expect(component.large()).toBe(false); });
  it('pack() returns the input', () => { expect(component.pack().id).toBe(1); });
  it('rarity() returns null for normal pack', () => { expect(component.rarity()).toBeNull(); });
  it('buy output emits', () => {
    const emitted: BoosterPack[] = [];
    component.buy.subscribe((v: BoosterPack) => emitted.push(v));
    component.buy.emit(PACK);
    expect(emitted.length).toBe(1);
  });
});
