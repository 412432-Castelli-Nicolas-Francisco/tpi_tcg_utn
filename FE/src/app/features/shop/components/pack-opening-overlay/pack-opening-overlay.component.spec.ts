import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PackOpeningOverlayComponent, OpeningBatchItem } from './pack-opening-overlay.component';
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
const BATCH: OpeningBatchItem[] = [{ pack: PACK, theme: THEME, cards: [] }];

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
    ref.setInput('batch', BATCH);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('phase starts as intro', () => { expect(component.phase()).toBe('intro'); });

  it('batch input is accessible', () => {
    expect(component.batch().length).toBe(1);
  });

  it('pack computed from batch', () => {
    expect(component.pack().name).toBe('Fire Pack');
  });

  it('cards computed is empty', () => {
    expect(component.cards()).toEqual([]);
  });

  it('close output emits', () => {
    let emitted = 0;
    component.close.subscribe(() => emitted++);
    component.close.emit();
    expect(emitted).toBe(1);
  });

  it('goToCollection output emits', () => {
    let emitted = 0;
    component.goToCollection.subscribe(() => emitted++);
    component.goToCollection.emit();
    expect(emitted).toBe(1);
  });
});
