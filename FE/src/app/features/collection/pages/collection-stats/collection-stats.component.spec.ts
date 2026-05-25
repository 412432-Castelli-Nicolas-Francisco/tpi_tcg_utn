import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { CollectionStatsComponent } from './collection-stats.component';
import { CardService, MOCK_CARDS } from '../../../../shared/services/card.service';
import { of } from 'rxjs';

describe('CollectionStatsComponent', () => {
  const ownedCount = 19;
  const totalCopies = 42;
  const percent = Math.round((ownedCount / MOCK_CARDS.length) * 100);
  const mockCardService = {
    getAllCards: jasmine.createSpy('getAllCards').and.returnValue(of(MOCK_CARDS))
  };

  beforeEach(async () => {
    mockCardService.getAllCards.calls.reset();
    mockCardService.getAllCards.and.returnValue(of(MOCK_CARDS));

    await TestBed.configureTestingModule({
      imports: [CollectionStatsComponent],
      providers: [
        {
          provide: CardService,
          useValue: mockCardService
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
    const component = fixture.componentInstance;
    fixture.detectChanges();

    // When
    fixture.detectChanges();

    // Then
    const compiled = fixture.nativeElement as HTMLElement;
    expect(mockCardService.getAllCards).toHaveBeenCalled();
    expect(component.ownedCount()).toBe(ownedCount);
    expect(component.total()).toBe(MOCK_CARDS.length);
    expect(component.totalCopies()).toBe(totalCopies);
    expect(component.percent()).toBe(percent);
    expect(compiled.textContent).toContain('Descubiertas');
    expect(compiled.textContent).toContain(`${ownedCount}/${MOCK_CARDS.length}`);
    expect(compiled.textContent).toContain('Total copias');
    expect(compiled.textContent).toContain(`${totalCopies}`);
    expect(compiled.textContent).toContain('Progreso Pokédex');
    expect(compiled.textContent).toContain(`${percent}%`);
  });

  it('should render filter chips', () => {
    const fixture = TestBed.createComponent(CollectionStatsComponent);
    fixture.detectChanges();

    // When
    fixture.detectChanges();

    // Then
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain(`Todas (${MOCK_CARDS.length})`);
    expect(compiled.textContent).toContain(`Descubiertas (${ownedCount})`);
    expect(compiled.textContent).toContain(`Sin descubrir (${MOCK_CARDS.length - ownedCount})`);
    expect(compiled.textContent).toContain('Grass');
    expect(compiled.textContent).toContain('Fire');
  });

  it('should render collection cards and support owned filter', () => {
    const fixture = TestBed.createComponent(CollectionStatsComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    // When
    component.activeFilter.set('owned');
    fixture.detectChanges();

    // Then
    const cards = fixture.debugElement.queryAll(By.css('.coll-card'));
    expect(component.filtered().length).toBe(ownedCount);
    expect(cards.length).toBe(ownedCount);
    expect(fixture.nativeElement.textContent).toContain(MOCK_CARDS[0].name);
  });
});
