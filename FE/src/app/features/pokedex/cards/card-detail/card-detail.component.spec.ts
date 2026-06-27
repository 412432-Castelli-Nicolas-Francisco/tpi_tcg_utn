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
    // El modo "collection" muestra siempre el Type con formatList(), que
    // devuelve la clave COMMON.NONE para arreglos vacíos (sin traducciones
    // cargadas el pipe devuelve la clave cruda).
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

    fixture.componentRef.setInput('displayMode', 'collection');
    fixture.componentRef.setInput('cardId', detailCard.id);
    fixture.detectChanges();
    tick();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('COMMON.NONE');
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

  // ── displayMode: split ────────────────────────────────────────────────────

  it('split mode renders the card name', fakeAsync(() => {
    fixture.componentRef.setInput('displayMode', 'split');
    fixture.componentRef.setInput('cardId', detailCard.id);
    fixture.detectChanges();
    tick();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Raichu');
  }));

  it('split mode shows attacks section', fakeAsync(() => {
    fixture.componentRef.setInput('displayMode', 'split');
    fixture.componentRef.setInput('cardId', detailCard.id);
    fixture.detectChanges(); tick(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('POKEDEX.DETAIL.ATTACKS');
  }));

  // ── displayMode: fullscreen ───────────────────────────────────────────────

  it('fullscreen mode renders the card name and rarity', fakeAsync(() => {
    fixture.componentRef.setInput('displayMode', 'fullscreen');
    fixture.componentRef.setInput('cardId', detailCard.id);
    fixture.detectChanges(); tick(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Raichu');
  }));

  it('fullscreen mode shows error state on generic error', fakeAsync(() => {
    cardService.response$ = throwError(() => new Error('network'));
    fixture.componentRef.setInput('displayMode', 'fullscreen');
    fixture.componentRef.setInput('cardId', 'bad-id');
    fixture.detectChanges(); tick(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Unable to load card details');
  }));

  // ── displayMode: panel - collectionCount y showCardBack ───────────────────

  it('panel mode shows collection count badge', fakeAsync(() => {
    fixture.componentRef.setInput('displayMode', 'panel');
    fixture.componentRef.setInput('collectionCount', 3);
    fixture.componentRef.setInput('cardId', detailCard.id);
    fixture.detectChanges(); tick(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('x3');
  }));

  // ── Trainer supertype en split ────────────────────────────────────────────

  it('match mode renders Trainer rules and omits the empty HP stat', fakeAsync(() => {
    cardService.response$ = of({
      ...detailCard,
      name: 'Evosoda',
      supertype: 'Trainer',
      subtypes: ['Item'],
      hp: undefined,
      attacks: [],
      abilities: [],
      rules: ['Search your deck for a card that evolves from 1 of your Pokémon.'],
    } as any);
    fixture.componentRef.setInput('displayMode', 'match');
    fixture.componentRef.setInput('cardId', 'xy1-116');
    fixture.detectChanges(); tick(); fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Search your deck');
    expect(fixture.nativeElement.textContent).not.toContain('POKEDEX.DETAIL.MATCH.HP');
  }));

  it('split mode renders Trainer card correctly', fakeAsync(() => {
    cardService.response$ = of({ ...detailCard, supertype: 'Trainer', subtypes: ['Item'], attacks: [], abilities: [], rules: ['Draw 2 cards.'] } as any);
    fixture.componentRef.setInput('displayMode', 'split');
    fixture.componentRef.setInput('cardId', 'xy1-trainer');
    fixture.detectChanges(); tick(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Item');
  }));

  // ── Energy supertype en split ─────────────────────────────────────────────

  it('split mode renders Energy card with flavor text when no rules', fakeAsync(() => {
    cardService.response$ = of({ ...detailCard, supertype: 'Energy', subtypes: ['Basic'], types: ['Fire'], rules: [], attacks: [], abilities: [] } as any);
    fixture.componentRef.setInput('displayMode', 'split');
    fixture.componentRef.setInput('cardId', 'xy1-energy');
    fixture.detectChanges(); tick(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Fire');
  }));

  // ── rarityKey ─────────────────────────────────────────────────────────────

  it('rarityKey: legendary para "Legendary"', () => {
    expect(component.rarityKey({ rarity: 'Legendary' } as any)).toBe('legendary');
  });

  it('rarityKey: legendary para "Secret Rare"', () => {
    expect(component.rarityKey({ rarity: 'Secret Rare' } as any)).toBe('legendary');
  });

  it('rarityKey: legendary para "Rare Holo EX"', () => {
    expect(component.rarityKey({ rarity: 'Rare Holo EX' } as any)).toBe('legendary');
  });

  it('rarityKey: epic para "Ultra Rare"', () => {
    expect(component.rarityKey({ rarity: 'Ultra Rare' } as any)).toBe('epic');
  });

  it('rarityKey: rare para "Rare"', () => {
    expect(component.rarityKey({ rarity: 'Rare' } as any)).toBe('rare');
  });

  it('rarityKey: uncommon para "Uncommon"', () => {
    expect(component.rarityKey({ rarity: 'Uncommon' } as any)).toBe('uncommon');
  });

  it('rarityKey: common para "Common"', () => {
    expect(component.rarityKey({ rarity: 'Common' } as any)).toBe('common');
  });

  it('rarityKey: common para rarity undefined', () => {
    expect(component.rarityKey({ rarity: undefined } as any)).toBe('common');
  });

  // ── rarityColor / rarityGlow / rarityLabel / hasShimmer / hasCosmos ───────

  it('rarityColor devuelve el color correcto y fallback', () => {
    expect(component.rarityColor('rare')).toBe('#0ea5e9');
    expect(component.rarityColor('unknown')).toBe('#9ca3af');
  });

  it('rarityGlow devuelve el glow correcto y fallback', () => {
    expect(component.rarityGlow('epic')).toContain('168,85,247');
    expect(component.rarityGlow('unknown')).toContain('156,163,175');
  });

  it('rarityLabel devuelve la clave i18n correcta y fallback', () => {
    expect(component.rarityLabel('holo')).toBe('SHOP.RARITY.HOLOGRAPHIC');
    expect(component.rarityLabel('unknown')).toBe('unknown');
  });

  it('hasShimmer es true para rare/epic/holo/legendary, false para common', () => {
    expect(component.hasShimmer('rare')).toBeTrue();
    expect(component.hasShimmer('epic')).toBeTrue();
    expect(component.hasShimmer('holo')).toBeTrue();
    expect(component.hasShimmer('legendary')).toBeTrue();
    expect(component.hasShimmer('common')).toBeFalse();
  });

  it('hasCosmos es true para epic/holo/legendary, false para otros', () => {
    expect(component.hasCosmos('epic')).toBeTrue();
    expect(component.hasCosmos('holo')).toBeTrue();
    expect(component.hasCosmos('legendary')).toBeTrue();
    expect(component.hasCosmos('rare')).toBeFalse();
    expect(component.hasCosmos('common')).toBeFalse();
  });

  // ── energyIcon / energyColor ──────────────────────────────────────────────

  it('energyIcon devuelve la clave para tipos conocidos', () => {
    expect(component.energyIcon('Fire')).toBeTruthy();
    expect(component.energyIcon('Water')).toBeTruthy();
    expect(component.energyIcon('Lightning')).toBeTruthy();
    expect(component.energyIcon('UnknownType')).toBeNull();
  });

  it('energyColor devuelve el color para tipos conocidos y fallback', () => {
    expect(component.energyColor('Fire')).toBe('#ef4444');
    expect(component.energyColor('Psychic')).toBe('#a855f7');
    expect(component.energyColor('Unknown')).toBe('rgba(200,200,200,0.5)');
  });

  // ── formatTypeLine ────────────────────────────────────────────────────────

  it('formatTypeLine para Pokémon con subtypes y types', () => {
    const result = component.formatTypeLine(detailCard);
    expect(result).toContain('POKEDEX.FILTER.POKEMON');
    expect(result).toContain('Stage 1');
    expect(result).toContain('Lightning');
  });

  it('formatTypeLine para Pokémon sin subtypes ni types', () => {
    const result = component.formatTypeLine({ ...detailCard, subtypes: [], types: [] } as any);
    expect(result).toBe('POKEDEX.FILTER.POKEMON');
  });

  it('formatTypeLine para Trainer', () => {
    const result = component.formatTypeLine({ ...detailCard, supertype: 'Trainer', subtypes: ['Item'] } as any);
    expect(result).toContain('POKEDEX.FILTER.TRAINER');
    expect(result).toContain('Item');
  });

  it('formatTypeLine para Trainer sin subtypes', () => {
    const result = component.formatTypeLine({ ...detailCard, supertype: 'Trainer', subtypes: [] } as any);
    expect(result).toBe('POKEDEX.FILTER.TRAINER');
  });

  it('formatTypeLine para Energy', () => {
    const result = component.formatTypeLine({ ...detailCard, supertype: 'Energy', subtypes: ['Basic'] } as any);
    expect(result).toContain('POKEDEX.FILTER.ENERGY');
  });

  it('formatTypeLine para supertype desconocido devuelve string vacío', () => {
    const result = component.formatTypeLine({ ...detailCard, supertype: 'Unknown' } as any);
    expect(result).toBe('');
  });

  // ── isPokemon / showRulesInPanel / formatList / matchupKey ────────────────

  it('isPokemon es true para supertype Pokémon', () => {
    expect(component.isPokemon(detailCard)).toBeTrue();
  });

  it('isPokemon es false para Trainer', () => {
    expect(component.isPokemon({ ...detailCard, supertype: 'Trainer' } as any)).toBeFalse();
  });

  it('showRulesInPanel es true cuando hay rules', () => {
    expect(component.showRulesInPanel({ rules: ['Rule 1'] } as any)).toBeTrue();
  });

  it('showRulesInPanel es false cuando no hay rules', () => {
    expect(component.showRulesInPanel({ rules: [] } as any)).toBeFalse();
  });

  it('formatList une los valores con coma', () => {
    expect(component.formatList(['Fire', 'Water'])).toBe('Fire, Water');
  });

  it('formatList devuelve None para lista vacía', () => {
    expect(component.formatList([])).toBe('COMMON.NONE');
  });

  it('formatList devuelve None para undefined', () => {
    expect(component.formatList(undefined)).toBe('COMMON.NONE');
  });

  it('matchupKey genera clave tipo:valor', () => {
    expect(component.matchupKey({ type: 'Fire', value: 'x2' })).toBe('Fire:x2');
  });

  // ── isHoloEX / holoRarity / cardDataRarity / holoMask ────────────────────

  it('isHoloEX es true para cartas con subtipo EX', () => {
    expect(component.isHoloEX({ subtypes: ['EX'] } as any)).toBeTrue();
  });

  it('isHoloEX es false sin subtipo EX', () => {
    expect(component.isHoloEX({ subtypes: ['Stage 1'] } as any)).toBeFalse();
  });

  it('isHoloEX es false con subtypes undefined', () => {
    expect(component.isHoloEX({} as any)).toBeFalse();
  });

  it('holoRarity devuelve la rareza del HOLO_FX para xy1-42', () => {
    const result = component.holoRarity({ id: 'xy1-42', subtypes: [] } as any);
    expect(result).toBe('rare holo');
  });

  it('holoRarity devuelve la rareza de la carta para EX', () => {
    const result = component.holoRarity({ id: 'unknown', subtypes: ['EX'], rarity: 'Rare Holo EX', cardId: '' } as any);
    expect(result).toBe('rare holo ex');
  });

  it('holoRarity devuelve null para carta normal', () => {
    const result = component.holoRarity({ id: 'xy1-31', subtypes: ['Stage 1'], rarity: 'Rare', cardId: '' } as any);
    expect(result).toBeNull();
  });

  it('cardDataRarity devuelve la rareza holo si la tiene', () => {
    expect(component.cardDataRarity({ id: 'xy1-42', subtypes: [] } as any)).toBe('rare holo');
  });

  it('cardDataRarity devuelve "basic" para carta sin holo', () => {
    expect(component.cardDataRarity({ id: 'xy1-31', subtypes: [], rarity: 'Rare', cardId: '' } as any)).toBe('basic');
  });

  it('holoMask devuelve URL para id conocido', () => {
    expect(component.holoMask({ id: 'xy1-1', cardId: '' } as any)).toContain('xy1-1_mask.png');
  });

  it('holoMask devuelve null para id desconocido', () => {
    expect(component.holoMask({ id: 'unknown-id', cardId: '' } as any)).toBeNull();
  });

  // ── statusColor ────────────────────────────────────────────────────────────

  it('statusColor devuelve color para cada estado', () => {
    expect(component.statusColor('POISONED')).toBe('#a855f7');
    expect(component.statusColor('BURNED')).toBe('#f97316');
    expect(component.statusColor('PARALYZED')).toBe('#eab308');
    expect(component.statusColor('ASLEEP')).toBe('#6366f1');
    expect(component.statusColor('CONFUSED')).toBe('#ec4899');
    expect(component.statusColor('UNKNOWN')).toBe('#666');
  });

  // ── scrollToData / scrollToFullscreenData / scrollToSplitData ────────────

  it('scrollToData no lanza error si los elementos no existen', () => {
    expect(() => component.scrollToData()).not.toThrow();
  });

  it('scrollToFullscreenData no lanza error si los elementos no existen', () => {
    expect(() => component.scrollToFullscreenData()).not.toThrow();
  });

  it('scrollToSplitData no lanza error si el elemento no existe', () => {
    expect(() => component.scrollToSplitData()).not.toThrow();
  });

  // ── closePanel ────────────────────────────────────────────────────────────

  it('closePanel emite close y resetea showCardBack', fakeAsync(() => {
    fixture.componentRef.setInput('cardId', detailCard.id);
    fixture.detectChanges(); tick();
    spyOn(component.close, 'emit');
    component.showCardBack.set(true);
    const event = new MouseEvent('click');
    component.closePanel(event);
    expect(component.showCardBack()).toBeFalse();
    expect(component.close.emit).toHaveBeenCalled();
  }));

  // ── cambio de displayMode resetea showCardBack ────────────────────────────

  it('cambiar displayMode resetea showCardBack', () => {
    fixture.componentRef.setInput('cardId', detailCard.id);
    fixture.componentRef.setInput('displayMode', 'collection');
    fixture.detectChanges();
    component.showCardBack.set(true);
    fixture.componentRef.setInput('displayMode', 'panel');
    fixture.detectChanges();
    expect(component.showCardBack()).toBeFalse();
  });

  // ── match mode con inPlayPokemon ──────────────────────────────────────────

  it('match mode muestra currentHp cuando hay inPlayPokemon', fakeAsync(() => {
    fixture.componentRef.setInput('displayMode', 'match');
    fixture.componentRef.setInput('inPlayPokemon', { currentHp: 60, maxHp: 90, attachedEnergies: [], damage: 30 });
    fixture.componentRef.setInput('cardId', detailCard.id);
    fixture.detectChanges(); tick(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('60');
    expect(fixture.nativeElement.textContent).toContain('90');
    expect(fixture.nativeElement.textContent).toContain('30');
  }));

  // ── panel mode error en generic error ─────────────────────────────────────

  it('panel mode muestra error genérico cuando falla la carga', fakeAsync(() => {
    cardService.response$ = throwError(() => new Error('timeout'));
    fixture.componentRef.setInput('displayMode', 'panel');
    fixture.componentRef.setInput('cardId', 'bad');
    fixture.detectChanges(); tick(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Unable to load card details');
  }));

  // ── split con Pokemon que tiene weaknesses/resistances/retreat ────────────

  it('split mode muestra debilidades y resistencias de Pokémon', fakeAsync(() => {
    fixture.componentRef.setInput('displayMode', 'split');
    fixture.componentRef.setInput('cardId', detailCard.id);
    fixture.detectChanges(); tick(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('WEAK');
    expect(fixture.nativeElement.textContent).toContain('RES');
    expect(fixture.nativeElement.textContent).toContain('RETREAT');
  }));
});
