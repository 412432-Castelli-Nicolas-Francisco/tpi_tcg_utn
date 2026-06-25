import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ClassicPackShelfComponent } from './classic-pack-shelf.component';
import { ShopThemeService } from '../../services/shop-theme.service';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';
import { BoosterPack } from '../../../../shared/models/shop.models';

const PACKS: BoosterPack[] = [
  { id: 1, name: 'Fire Pack', elementType: 'Fire', priceCoins: 100, imageUrl: '' } as any,
];

describe('ClassicPackShelfComponent', () => {
  let fixture: ComponentFixture<ClassicPackShelfComponent>;
  let component: ClassicPackShelfComponent;
  let ref: ComponentRef<ClassicPackShelfComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ClassicPackShelfComponent],
      providers: [provideTranslateService(), ShopThemeService],
    }).compileComponents();
    fixture = TestBed.createComponent(ClassicPackShelfComponent);
    ref = fixture.componentRef;
    ref.setInput('packs', PACKS);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('packs() returns input', () => { expect(component.packs().length).toBe(1); });
  it('loading defaults to false', () => { expect(component.loading()).toBe(false); });
  it('disabled defaults to false', () => { expect(component.disabled()).toBe(false); });
  it('buyPack output emits', () => {
    const emitted: BoosterPack[] = [];
    component.buyPack.subscribe((v: BoosterPack) => emitted.push(v));
    component.buyPack.emit(PACKS[0]);
    expect(emitted.length).toBe(1);
  });
});
