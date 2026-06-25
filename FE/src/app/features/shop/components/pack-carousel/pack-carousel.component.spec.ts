import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PackCarouselComponent } from './pack-carousel.component';
import { ShopThemeService } from '../../services/shop-theme.service';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';
import { BoosterPack } from '../../../../shared/models/shop.models';

const PACKS: BoosterPack[] = [
  { id: 1, name: 'Fire Pack', elementType: 'Fire', priceCoins: 100, imageUrl: '' } as any,
  { id: 2, name: 'Water Pack', elementType: 'Water', priceCoins: 100, imageUrl: '' } as any,
];

describe('PackCarouselComponent', () => {
  let fixture: ComponentFixture<PackCarouselComponent>;
  let component: PackCarouselComponent;
  let ref: ComponentRef<PackCarouselComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PackCarouselComponent],
      providers: [provideTranslateService(), ShopThemeService],
    }).compileComponents();

    fixture = TestBed.createComponent(PackCarouselComponent);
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
  it('activeIndex starts at 0', () => { expect(component.activeIndex()).toBe(0); });
  it('buyPack output emits', () => {
    const emitted: BoosterPack[] = [];
    component.buyPack.subscribe((v: BoosterPack) => emitted.push(v));
    component.buyPack.emit(PACKS[0]);
    expect(emitted.length).toBe(1);
  });
});
