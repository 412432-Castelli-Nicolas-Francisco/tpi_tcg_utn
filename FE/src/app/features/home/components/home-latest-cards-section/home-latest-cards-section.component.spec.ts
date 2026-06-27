import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HomeLatestCardsSectionComponent } from './home-latest-cards-section.component';
import { ShopThemeService } from '../../../shop/services/shop-theme.service';
import { provideTranslateService } from '@ngx-translate/core';
import { provideRouter } from '@angular/router';

describe('HomeLatestCardsSectionComponent', () => {
  let fixture: ComponentFixture<HomeLatestCardsSectionComponent>;
  let component: HomeLatestCardsSectionComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomeLatestCardsSectionComponent],
      providers: [provideTranslateService(), provideRouter([]), ShopThemeService],
    }).compileComponents();
    fixture = TestBed.createComponent(HomeLatestCardsSectionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('pack is defined', () => { expect(component.pack).toBeTruthy(); });
  it('packTheme is defined', () => { expect(component.packTheme).toBeTruthy(); });
});
