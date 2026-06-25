import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ElementalPackGridComponent } from './elemental-pack-grid.component';
import { ShopThemeService } from '../../services/shop-theme.service';

import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';
import { BoosterPack } from '../../../../shared/models/shop.models';

const PACKS: BoosterPack[] = [
  { id: 1, name: 'Fire Pack', elementType: 'Fire', priceCoins: 100, imageUrl: '' } as any,
  { id: 2, name: 'Water Pack', elementType: 'Water', priceCoins: 100, imageUrl: '' } as any,
];

describe('ElementalPackGridComponent', () => {
  let fixture: ComponentFixture<ElementalPackGridComponent>;
  let component: ElementalPackGridComponent;
  let ref: ComponentRef<ElementalPackGridComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ElementalPackGridComponent],
      providers: [
        provideTranslateService(),
        ShopThemeService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ElementalPackGridComponent);
    ref = fixture.componentRef;
    ref.setInput('packs', PACKS);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => component.ngOnDestroy());

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('packs() returns input', () => { expect(component.packs().length).toBe(2); });

  it('loading defaults to false', () => { expect(component.loading()).toBe(false); });

  it('disabled defaults to false', () => { expect(component.disabled()).toBe(false); });

  it('selectedType starts as Fire', () => { expect(component.selectedType()).toBe('Fire'); });

  it('elementTypes is non-empty array', () => { expect(component.elementTypes.length).toBeGreaterThan(0); });

  it('selectType() changes selectedType', () => {
    component.selectType('Water');
    expect(component.selectedType()).toBe('Water');
  });

  it('buyPack output emits', () => {
    const emitted: BoosterPack[] = [];
    component.buyPack.subscribe((v: BoosterPack) => emitted.push(v));
    component.buyPack.emit(PACKS[0]);
    expect(emitted.length).toBe(1);
  });
});
