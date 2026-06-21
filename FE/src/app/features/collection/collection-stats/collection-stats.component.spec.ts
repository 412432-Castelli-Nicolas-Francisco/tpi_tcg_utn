import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { of } from 'rxjs';
import { Card } from '../../../shared/models/card.models';
import { CardService } from '../../../shared/services/card.service';
import { CollectionService } from '../../../shared/services/collection.service';
import { TranslateModule } from '@ngx-translate/core';
import { CollectionStatsComponent } from './collection-stats.component';

const mockCards: Card[] = [
  {
    id: 'xy1-1',
    name: 'Venusaur',
    supertype: 'Pokémon',
    subtypes: ['Stage 2'],
    rarity: 'Rare',
    hp: 140,
    types: ['Grass'],
    imageSmallUrl: 'small.png',
    imageLargeUrl: 'large.png',
  },
  {
    id: 'xy1-2',
    name: 'Charmander',
    supertype: 'Pokémon',
    subtypes: ['Basic'],
    rarity: 'Common',
    hp: 50,
    types: ['Fire'],
    imageSmallUrl: 'small.png',
    imageLargeUrl: 'large.png',
  },
];

const mockCollection = [
  { card: mockCards[0], quantity: 2, obtainedAt: '2025-01-01' },
  { card: mockCards[1], quantity: 1, obtainedAt: '2025-01-02' },
];

const mockStats = {
  totalUniqueCards: 1,
  totalCardsInSet: 146,
  completionPercentage: 0.68,
  totalCardsWithQuantity: 2,
  rarityDistribution: [],
  typeDistribution: [{ supertype: 'Pokémon', count: 1 }],
  recentlyObtained: [],
};

class MockCardService {
  getAllCards() { return of(mockCards); }
  getCardById(id: string) { return of(mockCards.find(c => c.id === id) ?? mockCards[0]); }
}

class MockCollectionService {
  getMyCollection() { return of(mockCollection); }
  getCollectionStats() { return of(mockStats); }
  getCollectionView() {
    return of({ cards: mockCards, owned: mockCollection, stats: mockStats });
  }
}

describe('CollectionStatsComponent', () => {
  let fixture: ComponentFixture<CollectionStatsComponent>;
  let component: CollectionStatsComponent;
  let cardDetail: any;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CollectionStatsComponent, TranslateModule.forRoot()],
      providers: [
        { provide: CardService, useClass: MockCardService },
        { provide: CollectionService, useClass: MockCollectionService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CollectionStatsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render card grid with CardItemComponent', () => {
    const cardItems = fixture.debugElement.queryAll(By.css('app-card-item'));
    expect(cardItems.length).toBe(2);
  });

  it('should open CardDetailComponent on card click', () => {
    fixture.debugElement.query(By.css('app-card-item')).nativeElement.click();
    fixture.detectChanges();

    cardDetail = fixture.debugElement.query(By.css('app-card-detail'));
    expect(cardDetail).toBeTruthy();
    expect(cardDetail.componentInstance.cardId).toBe('xy1-1');
  });

  it('should close CardDetailComponent when close is emitted', () => {
    fixture.debugElement.query(By.css('app-card-item')).nativeElement.click();
    fixture.detectChanges();

    cardDetail = fixture.debugElement.query(By.css('app-card-detail'));
    cardDetail.componentInstance.close.emit();
    fixture.detectChanges();

    expect(fixture.debugElement.query(By.css('app-card-detail'))).toBeNull();
  });

  it('should forward collectionCount to CardDetailComponent on click', () => {
    fixture.debugElement.query(By.css('app-card-item')).nativeElement.click();
    fixture.detectChanges();

    cardDetail = fixture.debugElement.query(By.css('app-card-detail'));
    expect(cardDetail.componentInstance.collectionCount).toBe(2);
  });
});
