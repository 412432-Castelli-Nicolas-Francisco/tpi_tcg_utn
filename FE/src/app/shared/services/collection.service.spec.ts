import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { CollectionService } from './collection.service';

describe('CollectionService', () => {
  let service: CollectionService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        CollectionService
      ]
    });
    service = TestBed.inject(CollectionService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should return mock stats when useMocks is true', (done) => {
    // Given
    service.getCollectionStats().subscribe({
      next: (stats) => {
        // Then
        expect(stats.totalCardsInSet).toBe(146);
        expect(stats.totalUniqueCards).toBeGreaterThan(0);
        expect(stats.completionPercentage).toBeGreaterThan(0);
        expect(stats.rarityDistribution.length).toBeGreaterThan(0);
        expect(stats.typeDistribution.length).toBeGreaterThan(0);
        done();
      }
    });
  });

  it('should return mock collection items when useMocks is true', (done) => {
    // Given
    service.getMyCollection().subscribe({
      next: (items) => {
        // Then
        expect(items.length).toBeGreaterThan(0);
        expect(items[0].card).toBeTruthy();
        expect(items[0].quantity).toBeGreaterThan(0);
        done();
      }
    });
  });
});
