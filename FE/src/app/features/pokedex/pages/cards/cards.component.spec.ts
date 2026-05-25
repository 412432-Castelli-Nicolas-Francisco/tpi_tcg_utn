import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of, throwError } from 'rxjs';
import { ActivatedRoute } from '@angular/router';

import { CardsComponent } from './cards.component';
import { CardService } from '../../../../shared/services/card.service';
import { CardPage } from '../../../../shared/models/card.models';

const MOCK_CARD_PAGE: CardPage = {
  content: [
    {
      id: 'xy1-1',
      name: 'Venusaur-EX',
      supertype: 'Pokémon',
      subtypes: ['Basic', 'EX'],
      rarity: 'Ultra Rare',
      hp: 180,
      types: ['Grass'],
      attacks: [],
      weaknesses: [],
      resistances: [],
      abilities: [],
      imageSmallUrl: 'https://example.com/small.png',
      imageLargeUrl: 'https://example.com/large.png',
    },
    {
      id: 'xy1-2',
      name: 'M Venusaur-EX',
      supertype: 'Pokémon',
      subtypes: ['MEGA', 'EX'],
      rarity: 'Ultra Rare',
      hp: 230,
      types: ['Grass'],
      attacks: [],
      weaknesses: [],
      resistances: [],
      abilities: [],
      imageSmallUrl: 'https://example.com/small2.png',
      imageLargeUrl: 'https://example.com/large2.png',
    },
  ],
  totalElements: 146,
  totalPages: 8,
  number: 0,
  size: 20,
};

const MOCK_EMPTY_PAGE: CardPage = {
  content: [],
  totalElements: 0,
  totalPages: 0,
  number: 0,
  size: 20,
};

describe('CardsComponent', () => {
  let component: CardsComponent;
  let fixture: ComponentFixture<CardsComponent>;
  let cardServiceSpy: jasmine.SpyObj<CardService>;
  let router: Router;
  let navigateSpy: jasmine.Spy;

  beforeEach(async () => {
    cardServiceSpy = jasmine.createSpyObj('CardService', ['getCards']);
    cardServiceSpy.getCards.and.returnValue(of(MOCK_CARD_PAGE));

    const activatedRouteMock = {
      snapshot: { queryParams: {} },
      queryParams: of({}),
    };

    await TestBed.configureTestingModule({
      imports: [CardsComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: CardService, useValue: cardServiceSpy },
        { provide: ActivatedRoute, useValue: activatedRouteMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CardsComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    navigateSpy = spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));
    fixture.detectChanges();
  });

  // ── Initial load ─────────────────────────────────────────────────────────

  it('loads_first_page_on_init', () => {
    // Given: component just created
    // When: ngOnInit runs via fixture.detectChanges()
    // Then
    expect(cardServiceSpy.getCards).toHaveBeenCalledWith({
      page: 0,
      size: 20,
      name: undefined,
      supertype: undefined,
      rarity: undefined,
    });
    expect(component.cards()).toEqual(MOCK_CARD_PAGE.content);
    expect(component.totalElements()).toBe(146);
    expect(component.totalPages()).toBe(8);
    expect(component.isLoading()).toBeFalse();
  });

  // ── Pagination ───────────────────────────────────────────────────────────

  it('nextPage_increments_currentPage_and_reloads', () => {
    // Given: page 0 loaded
    expect(component.currentPage()).toBe(0);

    // When
    component.nextPage();

    // Then
    expect(component.currentPage()).toBe(1);
    expect(cardServiceSpy.getCards).toHaveBeenCalledWith(jasmine.objectContaining({ page: 1 }));
  });

  it('previousPage_decrements_currentPage_and_reloads', () => {
    // Given: page 1
    component.currentPage.set(1);

    // When
    component.previousPage();

    // Then
    expect(component.currentPage()).toBe(0);
    expect(cardServiceSpy.getCards).toHaveBeenCalledWith(jasmine.objectContaining({ page: 0 }));
  });

  it('previousPage_does_not_go_below_zero', () => {
    // Given: page 0
    component.currentPage.set(0);

    // When
    component.previousPage();

    // Then
    expect(component.currentPage()).toBe(0);
  });

  it('hasPrevious_is_false_on_first_page', () => {
    component.currentPage.set(0);
    expect(component.hasPrevious()).toBeFalse();
  });

  it('hasNext_is_false_on_last_page', () => {
    component.currentPage.set(7); // totalPages=8, last index=7
    expect(component.hasNext()).toBeFalse();
  });

  it('displayPageNumber_is_1_based', () => {
    component.currentPage.set(2);
    expect(component.displayPageNumber()).toBe(3);
  });

  // ── Filters ──────────────────────────────────────────────────────────────

  it('filter_by_type_sends_supertype_param_and_resets_page', () => {
    // Given
    component.currentPage.set(2);

    // When
    const event = { target: { value: 'Pokémon' } } as unknown as Event;
    component.onTypeChange(event);

    // Then
    expect(component.selectedType()).toBe('Pokémon');
    expect(component.currentPage()).toBe(0);
    expect(cardServiceSpy.getCards).toHaveBeenCalledWith(
      jasmine.objectContaining({ supertype: 'Pokémon', page: 0 })
    );
  });

  it('filter_by_rarity_sends_rarity_param_and_resets_page', () => {
    // Given
    component.currentPage.set(3);

    // When
    const event = { target: { value: 'Rare' } } as unknown as Event;
    component.onRarityChange(event);

    // Then
    expect(component.selectedRarity()).toBe('Rare');
    expect(component.currentPage()).toBe(0);
    expect(cardServiceSpy.getCards).toHaveBeenCalledWith(
      jasmine.objectContaining({ rarity: 'Rare', page: 0 })
    );
  });

  it('selecting_ALL_does_not_send_type_or_rarity_param', () => {
    // When
    const typeEvent = { target: { value: 'ALL' } } as unknown as Event;
    component.onTypeChange(typeEvent);

    // Then
    expect(cardServiceSpy.getCards).toHaveBeenCalledWith(
      jasmine.objectContaining({ supertype: undefined })
    );
  });

  // ── Search debounce ──────────────────────────────────────────────────────

  it('search_debounces_300ms_before_calling_service', fakeAsync(() => {
    // Given
    cardServiceSpy.getCards.calls.reset();

    // When: type quickly
    const inputEvent = { target: { value: 'char' } } as unknown as Event;
    component.onSearchInput(inputEvent);

    // Then: not called immediately
    expect(cardServiceSpy.getCards).not.toHaveBeenCalled();

    // When: wait debounce
    tick(300);

    // Then
    expect(component.searchTerm()).toBe('char');
    expect(cardServiceSpy.getCards).toHaveBeenCalledWith(
      jasmine.objectContaining({ name: 'char', page: 0 })
    );
  }));

  it('search_resets_page_to_zero', fakeAsync(() => {
    // Given
    component.currentPage.set(3);
    cardServiceSpy.getCards.calls.reset();

    // When
    const inputEvent = { target: { value: 'pika' } } as unknown as Event;
    component.onSearchInput(inputEvent);
    tick(300);

    // Then
    expect(component.currentPage()).toBe(0);
  }));

  // ── URL sync ─────────────────────────────────────────────────────────────

  it('reads_page_from_query_params_on_init', () => {
    // Given: route with page=2
    const routeWithPage = { snapshot: { queryParams: { page: '2' } }, queryParams: of({ page: '2' }) };
    TestBed.resetTestingModule();
    cardServiceSpy = jasmine.createSpyObj('CardService', ['getCards']);
    cardServiceSpy.getCards.and.returnValue(of(MOCK_CARD_PAGE));

    TestBed.configureTestingModule({
      imports: [CardsComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: CardService, useValue: cardServiceSpy },
        { provide: ActivatedRoute, useValue: routeWithPage },
      ],
    });

    const localFixture = TestBed.createComponent(CardsComponent);
    const localComponent = localFixture.componentInstance;
    localFixture.detectChanges();

    // Then
    expect(localComponent.currentPage()).toBe(2);
    expect(cardServiceSpy.getCards).toHaveBeenCalledWith(jasmine.objectContaining({ page: 2 }));
  });

  it('updateUrl_sets_query_params_on_navigation', () => {
    // Given
    component.currentPage.set(2);
    component.searchTerm.set('char');
    component.selectedType.set('Pokémon');
    component.selectedRarity.set('Rare');

    // When
    (component as any).updateUrl();

    // Then
    expect(navigateSpy).toHaveBeenCalledWith([], {
      relativeTo: jasmine.anything(),
      queryParams: { page: 2, name: 'char', supertype: 'Pokémon', rarity: 'Rare' },
      replaceUrl: true,
    });
  });

  it('updateUrl_omits_empty_filters', () => {
    // Given
    component.currentPage.set(0);
    component.searchTerm.set('');
    component.selectedType.set('ALL');
    component.selectedRarity.set('ALL');

    // When
    (component as any).updateUrl();

    // Then: only page should be in params
    const callArgs = navigateSpy.calls.mostRecent().args[1];
    expect(callArgs.queryParams).toEqual({ page: 0 });
  });

  // ── Error handling ───────────────────────────────────────────────────────

  it('sets_isLoading_false_on_service_error', () => {
    // Given
    cardServiceSpy.getCards.and.returnValue(throwError(() => new Error('Network error')));

    // When: trigger reload via page change
    component.nextPage();
    fixture.detectChanges();

    // Then
    expect(component.isLoading()).toBeFalse();
    expect(component.cards()).toEqual([]);
  });

  // ── Spotlight ────────────────────────────────────────────────────────────

  it('openSpotlight_sets_spotlightCard', () => {
    const card = MOCK_CARD_PAGE.content[0];
    component.openSpotlight(card);
    expect(component.spotlightCard()).toBe(card);
  });

  it('closeSpotlight_clears_spotlightCard', () => {
    component.openSpotlight(MOCK_CARD_PAGE.content[0]);
    component.closeSpotlight();
    expect(component.spotlightCard()).toBeNull();
  });

  // ── Rarity helpers ───────────────────────────────────────────────────────

  it('rarityKey_returns_legendary_for_secret_rare', () => {
    const card = { ...MOCK_CARD_PAGE.content[0], rarity: 'Secret Rare' };
    expect(component.rarityKey(card)).toBe('legendary');
  });

  it('rarityKey_returns_common_for_unknown_rarity', () => {
    const card = { ...MOCK_CARD_PAGE.content[0], rarity: 'Mythic' };
    expect(component.rarityKey(card)).toBe('common');
  });

  it('hasShimmer_returns_true_for_rare_and_above', () => {
    expect(component.hasShimmer('rare')).toBeTrue();
    expect(component.hasShimmer('common')).toBeFalse();
  });

  it('hasCosmos_returns_true_for_epic_and_above', () => {
    expect(component.hasCosmos('epic')).toBeTrue();
    expect(component.hasCosmos('rare')).toBeFalse();
  });
});
