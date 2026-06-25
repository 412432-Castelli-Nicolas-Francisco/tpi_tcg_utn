import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HomeNewsSection } from './home-news-section';
import { CardService } from '../../../../shared/services/card.service';
import { HomeService } from '../../home.service';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

describe('HomeNewsSection', () => {
  let fixture: ComponentFixture<HomeNewsSection>;
  let component: HomeNewsSection;

  beforeEach(async () => {
    const cardSpy = jasmine.createSpyObj('CardService', [
      'getCardsPageSummary', 'getCardsByIds', 'getAllCardsSummary',
    ]);
    cardSpy.getCardsPageSummary.and.returnValue(of({ content: [], totalElements: 0, totalPages: 0 }));
    cardSpy.getCardsByIds.and.returnValue(of([]));
    cardSpy.getAllCardsSummary.and.returnValue(of([]));

    const homeSpy = jasmine.createSpyObj('HomeService', ['getWeeklyActivePokemon']);
    homeSpy.getWeeklyActivePokemon.and.returnValue(of(null));

    await TestBed.configureTestingModule({
      imports: [HomeNewsSection],
      providers: [
        provideTranslateService(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CardService, useValue: cardSpy },
        { provide: HomeService, useValue: homeSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HomeNewsSection);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('weeklyCard starts null', () => { expect(component.weeklyCard()).toBeNull(); });
  it('updates is non-empty array', () => { expect(component.updates.length).toBeGreaterThan(0); });
  it('cards signal is an array', () => { expect(Array.isArray(component.cards())).toBe(true); });
});
