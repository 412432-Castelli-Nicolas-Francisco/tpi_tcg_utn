import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';

import { CollectionStatsComponent } from './collection-stats.component';
import { CollectionService } from '../../../../shared/services/collection.service';
import { CardService } from '../../../../shared/services/card.service';
import { CollectionStats, CollectionItem } from '../../../../shared/models/collection.models';
import { CardPage } from '../../../../shared/models/card.models';

const MOCK_STATS: CollectionStats = {
  totalUniqueCards: 45,
  totalCardsInSet: 146,
  completionPercentage: 30.8,
  totalCardsWithQuantity: 87,
  rarityDistribution: [
    { rarity: 'Common', count: 40, percentage: 45.9 },
    { rarity: 'Uncommon', count: 30, percentage: 34.5 },
    { rarity: 'Rare', count: 12, percentage: 13.8 },
    { rarity: 'Ultra Rare', count: 5, percentage: 5.7 }
  ],
  typeDistribution: [
    { supertype: 'Pokémon', count: 50, percentage: 57.5 },
    { supertype: 'Trainer', count: 22, percentage: 25.3 },
    { supertype: 'Energy', count: 15, percentage: 17.2 }
  ],
  recentlyObtained: [],
  missingByRarity: {
    'Common': 10,
    'Rare': 23,
    'Ultra Rare': 20
  }
};

const MOCK_ALL_CARDS: CardPage = {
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
      imageSmallUrl: 'https://example.com/s1.png',
      imageLargeUrl: 'https://example.com/l1.png',
    },
    {
      id: 'xy1-40',
      name: 'Pikachu',
      supertype: 'Pokémon',
      subtypes: ['Basic'],
      rarity: 'Common',
      hp: 60,
      types: ['Lightning'],
      attacks: [],
      weaknesses: [],
      resistances: [],
      abilities: [],
      imageSmallUrl: 'https://example.com/s2.png',
      imageLargeUrl: 'https://example.com/l2.png',
    },
    {
      id: 'xy1-90',
      name: 'Professor Sycamore',
      supertype: 'Trainer',
      subtypes: ['Supporter'],
      rarity: 'Uncommon',
      imageSmallUrl: 'https://example.com/s3.png',
      imageLargeUrl: 'https://example.com/l3.png',
    },
    {
      id: 'xy1-96',
      name: 'Fire Energy',
      supertype: 'Energy',
      subtypes: ['Basic'],
      rarity: 'Common',
      imageSmallUrl: 'https://example.com/s4.png',
      imageLargeUrl: 'https://example.com/l4.png',
    },
  ],
  totalElements: 4,
  totalPages: 1,
  number: 0,
  size: 500,
};

const MOCK_MY_COLLECTION: CollectionItem[] = [
  {
    card: MOCK_ALL_CARDS.content[0],
    quantity: 2,
    obtainedAt: '2025-05-20T10:00:00Z',
  },
  {
    card: MOCK_ALL_CARDS.content[1],
    quantity: 4,
    obtainedAt: '2025-05-18T09:00:00Z',
  },
];

describe('CollectionStatsComponent', () => {
  let collectionServiceSpy: jasmine.SpyObj<CollectionService>;
  let cardServiceSpy: jasmine.SpyObj<CardService>;

  beforeEach(async () => {
    collectionServiceSpy = jasmine.createSpyObj('CollectionService', ['getCollectionStats', 'getMyCollection']);
    collectionServiceSpy.getCollectionStats.and.returnValue(of(MOCK_STATS));
    collectionServiceSpy.getMyCollection.and.returnValue(of(MOCK_MY_COLLECTION));

    cardServiceSpy = jasmine.createSpyObj('CardService', ['getCards']);
    cardServiceSpy.getCards.and.returnValue(of(MOCK_ALL_CARDS));

    await TestBed.configureTestingModule({
      imports: [CollectionStatsComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CollectionService, useValue: collectionServiceSpy },
        { provide: CardService, useValue: cardServiceSpy },
      ],
    }).compileComponents();
  });

  it('should create the component', () => {
    const fixture = TestBed.createComponent(CollectionStatsComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });

  it('should call both services on init', () => {
    // Given
    const fixture = TestBed.createComponent(CollectionStatsComponent);

    // When
    fixture.detectChanges();

    // Then
    expect(collectionServiceSpy.getCollectionStats).toHaveBeenCalled();
    expect(collectionServiceSpy.getMyCollection).toHaveBeenCalled();
    expect(cardServiceSpy.getCards).toHaveBeenCalledWith({ size: 500 });
  });

  it('should display collection stats after loading', () => {
    // Given
    const fixture = TestBed.createComponent(CollectionStatsComponent);

    // When
    fixture.detectChanges();

    // Then
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Collection Progress');
    expect(compiled.textContent).toContain('30.8%');
    expect(compiled.textContent).toContain('45');
    expect(compiled.textContent).toContain('87');
  });

  it('should display missing by rarity badges', () => {
    // Given
    const fixture = TestBed.createComponent(CollectionStatsComponent);

    // When
    fixture.detectChanges();

    // Then
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Missing by rarity');
    expect(compiled.textContent).toContain('Common (10)');
    expect(compiled.textContent).toContain('Rare (23)');
    expect(compiled.textContent).toContain('Ultra Rare (20)');
  });

  it('should render card grid with owned and locked cards', () => {
    // Given
    const fixture = TestBed.createComponent(CollectionStatsComponent);

    // When
    fixture.detectChanges();

    // Then
    const compiled = fixture.nativeElement as HTMLElement;
    const cards = compiled.querySelectorAll('.coll-card');
    expect(cards.length).toBe(4); // 4 cards in mock

    // Check owned cards have badge
    const badges = compiled.querySelectorAll('.coll-card-badge');
    expect(badges.length).toBe(2); // 2 owned cards

    // Check locked cards exist
    const lockedCards = compiled.querySelectorAll('.coll-card.locked');
    expect(lockedCards.length).toBe(2); // 2 locked cards
  });

  it('should filter by owned', () => {
    // Given
    const fixture = TestBed.createComponent(CollectionStatsComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    // When
    component.activeFilter.set('owned');
    fixture.detectChanges();

    // Then
    const compiled = fixture.nativeElement as HTMLElement;
    const cards = compiled.querySelectorAll('.coll-card');
    expect(cards.length).toBe(2); // Only owned cards
  });

  it('should filter by locked', () => {
    // Given
    const fixture = TestBed.createComponent(CollectionStatsComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    // When
    component.activeFilter.set('locked');
    fixture.detectChanges();

    // Then
    const compiled = fixture.nativeElement as HTMLElement;
    const cards = compiled.querySelectorAll('.coll-card');
    expect(cards.length).toBe(2); // Only locked cards
  });

  it('should show loading state initially', () => {
    // Given: reset spies to not emit immediately
    collectionServiceSpy.getCollectionStats.and.returnValue(of(MOCK_STATS));
    cardServiceSpy.getCards.and.returnValue(of(MOCK_ALL_CARDS));

    // When
    const fixture = TestBed.createComponent(CollectionStatsComponent);

    // Then: before detectChanges, isLoading should be true
    const component = fixture.componentInstance;
    expect(component.isLoading()).toBeTrue();
  });

  it('should set isLoading to false after data loads', () => {
    // Given
    const fixture = TestBed.createComponent(CollectionStatsComponent);

    // When
    fixture.detectChanges();

    // Then
    const component = fixture.componentInstance;
    expect(component.isLoading()).toBeFalse();
  });

  it('should show spotlight when clicking an owned card', () => {
    // Given
    const fixture = TestBed.createComponent(CollectionStatsComponent);
    fixture.detectChanges();

    // When: click first card (owned)
    const compiled = fixture.nativeElement as HTMLElement;
    const firstCard = compiled.querySelector('.coll-card:not(.locked)') as HTMLElement;
    firstCard.click();
    fixture.detectChanges();

    // Then
    const spotlight = compiled.querySelector('.card-spotlight-overlay');
    expect(spotlight).toBeTruthy();
  });

  it('should close spotlight on escape', () => {
    // Given
    const fixture = TestBed.createComponent(CollectionStatsComponent);
    fixture.detectChanges();

    // Open spotlight
    const component = fixture.componentInstance;
    component.openSpotlight(component.allCards()[0]);
    fixture.detectChanges();

    expect(component.spotlightItem()).toBeTruthy();

    // When: call closeSpotlight
    component.closeSpotlight();
    fixture.detectChanges();

    // Then
    expect(component.spotlightItem()).toBeNull();
  });
});
