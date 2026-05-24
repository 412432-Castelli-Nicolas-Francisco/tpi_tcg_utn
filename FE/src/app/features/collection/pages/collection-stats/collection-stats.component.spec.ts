import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { CollectionStatsComponent } from './collection-stats.component';
import { CollectionService } from '../../../../shared/services/collection.service';
import { of } from 'rxjs';
import { CollectionStats } from '../../../../shared/models/collection.models';

describe('CollectionStatsComponent', () => {
  const mockStats: CollectionStats = {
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
    recentlyObtained: []
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CollectionStatsComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: CollectionService,
          useValue: {
            getCollectionStats: () => of(mockStats)
          }
        }
      ]
    }).compileComponents();
  });

  it('should create the component', () => {
    const fixture = TestBed.createComponent(CollectionStatsComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });

  it('should display collection stats after loading', () => {
    const fixture = TestBed.createComponent(CollectionStatsComponent);
    fixture.detectChanges();

    // When
    fixture.detectChanges();

    // Then
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('My Collection');
    expect(compiled.textContent).toContain('30.8%');
    expect(compiled.textContent).toContain('45');
    expect(compiled.textContent).toContain('87');
  });

  it('should render rarity distribution', () => {
    const fixture = TestBed.createComponent(CollectionStatsComponent);
    fixture.detectChanges();

    // When
    fixture.detectChanges();

    // Then
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Common');
    expect(compiled.textContent).toContain('Ultra Rare');
  });

  it('should render type distribution', () => {
    const fixture = TestBed.createComponent(CollectionStatsComponent);
    fixture.detectChanges();

    // When
    fixture.detectChanges();

    // Then
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Pokémon');
    expect(compiled.textContent).toContain('Trainer');
  });
});
