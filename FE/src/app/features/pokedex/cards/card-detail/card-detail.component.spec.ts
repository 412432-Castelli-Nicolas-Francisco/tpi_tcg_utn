import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Observable, Subject, of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { TranslateModule } from '@ngx-translate/core';
import { Card } from '../../../../shared/models/card.models';
import { CardService } from '../../../../shared/services/card.service';
import { CardDetailComponent } from './card-detail.component';

const detailCard: Card = {
  id: 'xy1-31',
  number: '31',
  name: 'Raichu',
  supertype: 'Pokémon',
  subtypes: ['Stage 1'],
  rarity: 'Rare',
  hp: 90,
  types: ['Lightning'],
  evolvesFrom: 'Pikachu',
  attacks: [
    {
      name: 'Circle Circuit',
      cost: ['Lightning', 'Colorless'],
      convertedEnergyCost: 2,
      damage: '20x',
      text: 'Does 20 damage times the number of your Benched Pokemon.',
    },
  ],
  weaknesses: [{ type: 'Fighting', value: 'x2' }],
  resistances: [{ type: 'Metal', value: '-20' }],
  abilities: [],
  retreatCost: ['Colorless'],
  convertedRetreatCost: 1,
  imageSmallUrl: 'small.png',
  imageLargeUrl: 'large.png',
};

class MockCardService {
  response$: Observable<Card> = of(detailCard);

  getCardById() {
    return this.response$;
  }
}

describe('CardDetailComponent', () => {
  let fixture: ComponentFixture<CardDetailComponent>;
  let component: CardDetailComponent;
  let cardService: MockCardService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CardDetailComponent, TranslateModule.forRoot()],
      providers: [{ provide: CardService, useClass: MockCardService }],
    }).compileComponents();

    fixture = TestBed.createComponent(CardDetailComponent);
    component = fixture.componentInstance;
    cardService = TestBed.inject(CardService) as unknown as MockCardService;
  });

  it('should show loading before the detail request resolves', () => {
    const pending = new Subject<Card>();
    cardService.response$ = pending.asObservable();

    fixture.componentRef.setInput('cardId', detailCard.id);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('POKEDEX.DETAIL.LOADING');

    pending.next(detailCard);
    pending.complete();
  });

  it('should render the large image and full attributes', fakeAsync(() => {
    fixture.componentRef.setInput('displayMode', 'panel');
    fixture.componentRef.setInput('cardId', detailCard.id);
    fixture.detectChanges();
    tick();
    fixture.detectChanges();

    const img = fixture.debugElement.query(By.css('.panel-card-img')).nativeElement as HTMLImageElement;
    const text = fixture.nativeElement.textContent;

    expect(img.getAttribute('src')).toBe(detailCard.imageLargeUrl);
    expect(text).toContain('#31');
    expect(text).toContain('POKEDEX.DETAIL.ATTACKS');
    expect(text).toContain('Circle Circuit');
    expect(text).toContain('POKEDEX.DETAIL.WEAKNESSES');
    expect(text).toContain('Fighting');
    expect(text).toContain('POKEDEX.DETAIL.RESISTANCES');
    expect(text).toContain('Metal');
    expect(text).toContain('POKEDEX.DETAIL.RETREAT');
    expect(text).toContain('Colorless');
  }));

  it('should render None for empty attribute arrays', fakeAsync(() => {
    // El modo "match" muestra siempre Types y Retreat con formatList(),
    // que devuelve "None" para arreglos vacíos.
    cardService.response$ = of({
      ...detailCard,
      types: [],
      attacks: [],
      abilities: [],
      weaknesses: [],
      resistances: [],
      retreatCost: [],
      convertedRetreatCost: undefined,
    });

    fixture.componentRef.setInput('displayMode', 'match');
    fixture.componentRef.setInput('cardId', detailCard.id);
    fixture.detectChanges();
    tick();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('None');
  }));

  it('should show a not found message for 404 errors', fakeAsync(() => {
    cardService.response$ = throwError(() => new HttpErrorResponse({ status: 404 }));

    fixture.componentRef.setInput('cardId', 'missing-card');
    fixture.detectChanges();
    tick();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Card not found');
  }));

  it('should emit close from the button and Escape key', fakeAsync(() => {
    spyOn(component.close, 'emit');

    fixture.componentRef.setInput('cardId', detailCard.id);
    fixture.detectChanges();
    tick();
    fixture.detectChanges();

    fixture.debugElement.query(By.css('.spotlight-close')).nativeElement.click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    expect(component.close.emit).toHaveBeenCalledTimes(2);
  }));

  it('card signal is null before cardId input is set', () => {
    expect(component.card()).toBeNull();
  });

  it('loading signal starts false before any card is requested', () => {
    expect(component.isLoading()).toBeFalse();
  });

  it('card() resolves when cardId is set', fakeAsync(() => {
    fixture.componentRef.setInput('cardId', detailCard.id);
    fixture.detectChanges();
    tick();
    expect(component.card()).toEqual(detailCard);
  }));

  it('loading() becomes false after card loads', fakeAsync(() => {
    fixture.componentRef.setInput('cardId', detailCard.id);
    fixture.detectChanges();
    tick();
    expect(component.isLoading()).toBeFalse();
  }));
});
