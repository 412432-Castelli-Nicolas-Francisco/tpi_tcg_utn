import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PackOpeningOverlayComponent } from './pack-opening-overlay.component';
import { AudioService } from '../../../../shared/services/audio.service';
import { RarityService } from '../../services/rarity.service';
import { ShopThemeService, PackTheme } from '../../services/shop-theme.service';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';
import { BoosterPack } from '../../../../shared/models/shop.models';

const THEME: PackTheme = {
  bg: 'rgba(239,68,68,0.12)', hot: false, emoji: '🔥', themeColor: '#ef4444',
  packColors: { c1: '#3b0f0f', c2: '#1a0000', border: 'rgba(239,68,68,0.7)', glow: 'rgba(239,68,68,0.5)' },
};
const PACK: BoosterPack = { id: 1, name: 'Fire Pack', elementType: 'Fire', priceCoins: 100, imageUrl: '' } as any;

describe('PackOpeningOverlayComponent', () => {
  let fixture: ComponentFixture<PackOpeningOverlayComponent>;
  let component: PackOpeningOverlayComponent;
  let ref: ComponentRef<PackOpeningOverlayComponent>;

  beforeEach(async () => {
    const audioSpy = jasmine.createSpyObj('AudioService', ['play', 'stop', 'playPackOpen']);

    await TestBed.configureTestingModule({
      imports: [PackOpeningOverlayComponent],
      providers: [
        provideTranslateService(),
        RarityService,
        ShopThemeService,
        { provide: AudioService, useValue: audioSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PackOpeningOverlayComponent);
    ref = fixture.componentRef;
    ref.setInput('pack', PACK);
    ref.setInput('theme', THEME);
    ref.setInput('cards', []);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('phase starts as intro', () => { expect(component.phase()).toBe('intro'); });
  it('revealedCount starts at 0', () => { expect(component.revealedCount()).toBe(0); });
  it('packIndex defaults to 0', () => { expect(component.packIndex()).toBe(0); });
  it('totalPacks defaults to 1', () => { expect(component.totalPacks()).toBe(1); });
  it('close output emits', () => {
    let emitted = 0;
    component.close.subscribe(() => emitted++);
    component.close.emit();
    expect(emitted).toBe(1);
  });
});
