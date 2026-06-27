import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { of } from 'rxjs';
import { Card } from '../../../shared/models/card.models';
import { CollectionService } from '../../../shared/services/collection.service';
import { CardService } from '../../../shared/services/card.service';
import { AudioService } from '../../../shared/services/audio.service';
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
  typeDistribution: [{ supertype: 'Pokémon', count: 1, percentage: 100 }],
  recentlyObtained: [],
};

class MockCollectionService {
  getCollectionView() {
    return of({ cards: mockCards, owned: mockCollection, stats: mockStats });
  }
}

class MockCardService {
  getCollectibleCards() {
    return of([{ name: 'sr-hernan', imageUrl: '/custom-cards/collectible/sr-hernan.png' }]);
  }
  getCardById() { return of(null); }
}

describe('CollectionStatsComponent', () => {
  let fixture: ComponentFixture<CollectionStatsComponent>;
  let component: CollectionStatsComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CollectionStatsComponent, TranslateModule.forRoot()],
      providers: [
        { provide: CollectionService, useClass: MockCollectionService },
        { provide: CardService, useClass: MockCardService },
        { provide: AudioService, useValue: jasmine.createSpyObj('AudioService', ['playSfx', 'fadeOutAndStop', 'cancelMutedSfx']) },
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
    expect(cardItems.length).toBeGreaterThan(0);
  });

  it('should open CardDetailComponent on card click', () => {
    const cardItem = fixture.debugElement.query(By.css('app-card-item'));
    cardItem.nativeElement.click();
    fixture.detectChanges();

    const cardDetail = fixture.debugElement.query(By.css('app-card-detail'));
    expect(cardDetail).toBeTruthy();
    expect(cardDetail.componentInstance.cardId()).toBe('xy1-1');
  });

  it('should use split displayMode for CardDetailComponent', () => {
    const cardItem = fixture.debugElement.query(By.css('app-card-item'));
    cardItem.nativeElement.click();
    fixture.detectChanges();

    const cardDetail = fixture.debugElement.query(By.css('app-card-detail'));
    expect(cardDetail.componentInstance.displayMode()).toBe('split');
  });

  it('should close CardDetailComponent when close is emitted', () => {
    const cardItem = fixture.debugElement.query(By.css('app-card-item'));
    cardItem.nativeElement.click();
    fixture.detectChanges();

    const cardDetail = fixture.debugElement.query(By.css('app-card-detail'));
    cardDetail.componentInstance.close.emit();
    fixture.detectChanges();

    expect(fixture.debugElement.query(By.css('app-card-detail'))).toBeNull();
  });

  it('should show count badge for owned cards', () => {
    const cardItem = fixture.debugElement.query(By.css('app-card-item'));
    cardItem.nativeElement.click();
    fixture.detectChanges();

    const badge = fixture.debugElement.query(By.css('.card-detail-count'));
    expect(badge).toBeTruthy();
    expect(badge.nativeElement.textContent).toContain('2');
  });

  // ── filteredItems ramas ────────────────────────────────────────────────────

  it('filteredItems() retorna solo owned si showAllCards es false', () => {
    component.showAllCards.set(false);
    fixture.detectChanges();
    const items = component['filteredItems']();
    expect(items.every(i => i.count > 0)).toBeTrue();
  });

  it('filteredItems() retorna todas las cartas si showAllCards es true', () => {
    component.showAllCards.set(true);
    fixture.detectChanges();
    const items = component['filteredItems']();
    expect(items.length).toBeGreaterThan(0);
  });

  it('filteredItems() filtra por typeFilter pokemon', () => {
    component.showAllCards.set(true);
    component['activeFilterType'].set('pokemon');
    fixture.detectChanges();
    const items = component['filteredItems']();
    expect(items.every(i => i.card.subtypes != null || i.card.supertype === 'Pokémon')).toBeTrue();
  });

  it('filteredItems() filtra por energyType Fire', () => {
    component.showAllCards.set(true);
    component['activeEnergyType'].set('Fire');
    fixture.detectChanges();
    const items = component['filteredItems']();
    // Charmander es Fire, Venusaur es Grass — solo Charmander
    expect(items.some(i => i.card.name === 'Charmander')).toBeTrue();
    expect(items.some(i => i.card.name === 'Venusaur')).toBeFalse();
  });

  it('filteredItems() filtra por searchQuery', () => {
    component.showAllCards.set(true);
    component['searchQuery'].set('venusaur');
    fixture.detectChanges();
    const items = component['filteredItems']();
    expect(items.length).toBe(1);
    expect(items[0].card.name).toBe('Venusaur');
  });

  it('ownedCount() cuenta cartas poseídas', () => {
    expect(component['ownedCount']()).toBe(2);
  });

  it('missingCount() calcula diferencia', () => {
    expect(component['missingCount']()).toBe(144);
  });

  it('completionPct() retorna porcentaje redondeado', () => {
    expect(component['completionPct']()).toBe(Math.round(2 / 146 * 100));
  });

  // ── setFilter ─────────────────────────────────────────────────────────────

  it('setFilter() activa el filtro pokemon', () => {
    component.setFilter('pokemon');
    expect(component.activeFilterType()).toBe('pokemon');
  });

  it('setFilter() desactiva el filtro si ya estaba activo', () => {
    component.setFilter('trainer');
    component.setFilter('trainer');
    expect(component.activeFilterType()).toBe('all');
  });

  it('setFilter() cambia de un tipo a otro', () => {
    component.setFilter('energy');
    expect(component.activeFilterType()).toBe('energy');
    component.setFilter('trainer');
    expect(component.activeFilterType()).toBe('trainer');
  });

  // ── toggleShowAll ─────────────────────────────────────────────────────────

  it('toggleShowAll() alterna showAllCards', () => {
    expect(component.showAllCards()).toBeFalse();
    component.toggleShowAll();
    expect(component.showAllCards()).toBeTrue();
    component.toggleShowAll();
    expect(component.showAllCards()).toBeFalse();
  });

  // ── setEnergyType ─────────────────────────────────────────────────────────

  it('setEnergyType() activa el tipo de energía', () => {
    component.setEnergyType('Water');
    expect(component.activeEnergyType()).toBe('Water');
  });

  it('setEnergyType() desactiva si ya estaba activo', () => {
    component.setEnergyType('Water');
    component.setEnergyType('Water');
    expect(component.activeEnergyType()).toBeNull();
  });

  // ── setSearch ─────────────────────────────────────────────────────────────

  it('setSearch() actualiza searchQuery', () => {
    const event = { target: { value: 'bulba' } } as unknown as Event;
    component.setSearch(event);
    expect(component.searchQuery()).toBe('bulba');
  });

  // ── toggleEnergyDropdown / onDocumentClick ────────────────────────────────

  it('toggleEnergyDropdown() alterna showEnergyDropdown', () => {
    const event = new MouseEvent('click');
    component.toggleEnergyDropdown(event);
    expect(component.showEnergyDropdown()).toBeTrue();
    component.toggleEnergyDropdown(event);
    expect(component.showEnergyDropdown()).toBeFalse();
  });

  it('onDocumentClick() cierra el dropdown de energía', () => {
    component.showEnergyDropdown.set(true);
    component.onDocumentClick();
    expect(component.showEnergyDropdown()).toBeFalse();
  });

  // ── holoLayersFor ─────────────────────────────────────────────────────────

  it('holoLayersFor() retorna capas para carta conocida', () => {
    const cc = { name: 'sr-hernan', imageUrl: '/custom-cards/collectible/sr-hernan.png' } as any;
    const layers = component.holoLayersFor(cc);
    expect(layers).not.toBeNull();
    expect(layers!.length).toBeGreaterThan(0);
  });

  it('holoLayersFor() retorna null para carta sin holo', () => {
    const cc = { name: 'unknown-card', imageUrl: '/custom-cards/collectible/unknown-card.png' } as any;
    expect(component.holoLayersFor(cc)).toBeNull();
  });

  it('holoLayersFor() maneja imageUrl vacía', () => {
    const cc = { name: '', imageUrl: '' } as any;
    expect(component.holoLayersFor(cc)).toBeNull();
  });

  // ── inspectRarity ─────────────────────────────────────────────────────────

  it('inspectRarity() retorna clave i18n para carta conocida', () => {
    expect(component.inspectRarity('sr-hernan')).toBe('COLLECTION.COLLECTIBLE.RARITY_SECRET');
  });

  it('inspectRarity() retorna clave secreta por defecto para desconocidos', () => {
    expect(component.inspectRarity('unknown-key')).toBe('COLLECTION.COLLECTIBLE.RARITY_SECRET');
  });

  it('inspectRarity() retorna ULTRA para rami-dev', () => {
    expect(component.inspectRarity('rami-dev')).toBe('COLLECTION.COLLECTIBLE.RARITY_ULTRA');
  });

  // ── attacksFor ────────────────────────────────────────────────────────────

  it('attacksFor() retorna ataques para carta conocida', () => {
    const attacks = component.attacksFor('sr-hernan');
    expect(attacks.length).toBe(2);
    expect(attacks[0].damage).toBe('999');
  });

  it('attacksFor() retorna array vacío para carta desconocida', () => {
    expect(component.attacksFor('no-such-card')).toEqual([]);
  });

  // ── filteredItems con energyProfile ──────────────────────────────────────

  it('filteredItems() incluye carta con energyProfile.provides cuando coincide', () => {
    const dualEnergy: Card = {
      id: 'de1', name: 'Double Colorless', supertype: 'Energy', subtypes: ['Special'], rarity: 'Common',
      imageSmallUrl: '', imageLargeUrl: '', energyProfile: { kind: 'SPECIAL', provides: ['Colorless'], units: 2, attachToAny: true, providesAny: false, onAttachDamage: 0 }
    };
    component['allCards'].set([...mockCards, dualEnergy]);
    component.showAllCards.set(true);
    component.activeEnergyType.set('Colorless');
    fixture.detectChanges();
    const items = component['filteredItems']();
    expect(items.some(i => i.card.name === 'Double Colorless')).toBeTrue();
  });

  it('filteredItems() con energy supertype incluye carta con nombre igual al tipo', () => {
    const lightningEnergy: Card = {
      id: 'le1', name: 'Lightning', supertype: 'Energy', subtypes: ['Basic'], rarity: 'Common',
      imageSmallUrl: '', imageLargeUrl: ''
    };
    component['allCards'].set([lightningEnergy]);
    component.showAllCards.set(true);
    component.activeEnergyType.set('Lightning');
    fixture.detectChanges();
    const items = component['filteredItems']();
    expect(items.some(i => i.card.name === 'Lightning')).toBeTrue();
  });

  // ── toggleCollectible ─────────────────────────────────────────────────────

  it('toggleCollectible() carga las cartas coleccionables la primera vez', () => {
    expect(component.showCollectible()).toBeFalse();
    expect(component.collectibleLoaded()).toBeFalse();
    component.toggleCollectible();
    expect(component.showCollectible()).toBeTrue();
    expect(component.collectibleCards().length).toBeGreaterThan(0);
    expect(component.collectibleLoaded()).toBeTrue();
  });

  it('toggleCollectible() no vuelve a cargar si ya están cargadas', () => {
    component.toggleCollectible(); // carga
    component.toggleCollectible(); // oculta
    component.toggleCollectible(); // muestra sin recargar (ya cargado)
    expect(component.collectibleLoaded()).toBeTrue();
  });

  // ── onHoloMove / onHoloLeave ──────────────────────────────────────────────

  it('onHoloMove() actualiza custom properties de la carta', () => {
    const card = document.createElement('div');
    card.classList.add('card');
    const innerEl = document.createElement('div');
    card.appendChild(innerEl);
    document.body.appendChild(card);

    spyOn(innerEl, 'getBoundingClientRect').and.returnValue({ left: 0, top: 0, width: 100, height: 150 } as DOMRect);

    const event = { currentTarget: innerEl, clientX: 50, clientY: 75 } as unknown as PointerEvent;
    component.onHoloMove(event);
    expect(card.style.getPropertyValue('--pointer-x')).not.toBe('');
    document.body.removeChild(card);
  });

  it('onHoloMove() no falla si no hay elemento .card en el DOM', () => {
    const orphan = document.createElement('div');
    spyOn(orphan, 'getBoundingClientRect').and.returnValue({ left: 0, top: 0, width: 100, height: 100 } as DOMRect);
    const event = { currentTarget: orphan, clientX: 10, clientY: 10 } as unknown as PointerEvent;
    expect(() => component.onHoloMove(event)).not.toThrow();
  });

  it('onHoloLeave() no falla si no hay elemento .card en el DOM', () => {
    const orphan = document.createElement('div');
    const event = { currentTarget: orphan } as unknown as PointerEvent;
    expect(() => component.onHoloLeave(event)).not.toThrow();
  });

  // ── ramas inspect ─────────────────────────────────────────────────────────

  it('openInspect() does nothing when layers is null', () => {
    const cc = { imageUrl: '/img.png', name: 'Pikachu' } as any;
    component.openInspect(cc, null);
    expect(component.inspecting()).toBeNull();
  });

  it('openInspect() does nothing when layers is empty array', () => {
    const cc = { imageUrl: '/img.png', name: 'Pikachu' } as any;
    component.openInspect(cc, []);
    expect(component.inspecting()).toBeNull();
  });

  it('openInspect() sets inspecting when layers exist', () => {
    const cc = { imageUrl: '/img/pika.png', name: 'Pikachu' } as any;
    component.openInspect(cc, [{ fx: 'holo.png', mask: 'mask.png' }]);
    expect(component.inspecting()).not.toBeNull();
    expect(component.inspecting()?.name).toBe('Pikachu');
  });

  it('closeInspect() clears inspecting', () => {
    component.inspecting.set({ key: 'pika', layers: [], imageUrl: '', name: 'Pikachu' });
    component.closeInspect();
    expect(component.inspecting()).toBeNull();
  });

  it('onInspectBackdrop() closes when insMoved is false', () => {
    component.inspecting.set({ key: 'pika', layers: [], imageUrl: '', name: 'Pikachu' });
    (component as any).insMoved = false;
    component.onInspectBackdrop();
    expect(component.inspecting()).toBeNull();
  });

  it('onInspectBackdrop() does not close when insMoved is true', () => {
    component.inspecting.set({ key: 'pika', layers: [], imageUrl: '', name: 'Pikachu' });
    (component as any).insMoved = true;
    component.onInspectBackdrop();
    expect(component.inspecting()).not.toBeNull();
    expect((component as any).insMoved).toBeFalse();
  });

  it('onInspectDown() starts dragging', () => {
    const event = { clientX: 100, clientY: 100, preventDefault: () => {} } as unknown as MouseEvent;
    component.onInspectDown(event);
    expect((component as any).insDragging).toBeTrue();
  });

  it('onInspectDrag() does nothing when not dragging', () => {
    (component as any).insDragging = false;
    const event = { clientX: 100, clientY: 100 } as MouseEvent;
    component.onInspectDrag(event);
    expect((component as any).insMoved).toBeFalse();
  });

  it('onInspectDrag() updates rotation when dragging', () => {
    spyOn(window, 'requestAnimationFrame').and.returnValue(1 as any);
    (component as any).insDragging = true;
    (component as any).insPrevX = 50;
    (component as any).insPrevY = 50;
    const event = { clientX: 60, clientY: 55 } as MouseEvent;
    component.onInspectDrag(event);
    expect((component as any).insMoved).toBeTrue();
  });

  it('onInspectUp() does nothing when not dragging', () => {
    (component as any).insDragging = false;
    component.onInspectUp();
    expect((component as any).insDragging).toBeFalse();
  });

  it('onInspectUp() stops dragging', () => {
    spyOn(window, 'requestAnimationFrame').and.returnValue(1 as any);
    (component as any).insDragging = true;
    component.onInspectUp();
    expect((component as any).insDragging).toBeFalse();
  });

  // ── onInspectHover / onInspectHoverEnd ────────────────────────────────────

  it('onInspectHover() no hace nada cuando está arrastrando', () => {
    (component as any).insDragging = true;
    component.onInspectHover({ clientX: 100, clientY: 100, currentTarget: document.createElement('div') } as any);
    expect((component as any).insHovering).toBeFalse();
  });

  it('onInspectHover() actualiza hovering cuando no está arrastrando', () => {
    spyOn(window, 'requestAnimationFrame').and.returnValue(1 as any);
    (component as any).insDragging = false;
    const div = document.createElement('div');
    spyOn(div, 'getBoundingClientRect').and.returnValue({ left: 0, top: 0, width: 200, height: 300 } as DOMRect);
    component.onInspectHover({ clientX: 50, clientY: 50, currentTarget: div } as any);
    expect((component as any).insHovering).toBeTrue();
  });

  it('onInspectHoverEnd() no hace nada cuando está arrastrando', () => {
    (component as any).insDragging = true;
    (component as any).insHovering = true;
    component.onInspectHoverEnd();
    expect((component as any).insHovering).toBeTrue();
  });

  it('onInspectHoverEnd() limpia hovering cuando no está arrastrando', () => {
    spyOn(window, 'requestAnimationFrame').and.returnValue(1 as any);
    (component as any).insDragging = false;
    (component as any).insHovering = true;
    component.onInspectHoverEnd();
    expect((component as any).insHovering).toBeFalse();
  });

  // ── onInspectReset ────────────────────────────────────────────────────────

  it('onInspectReset() resetea la rotación a 0', () => {
    spyOn(window, 'requestAnimationFrame').and.returnValue(1 as any);
    (component as any).insRotX = 30;
    (component as any).insRotY = 30;
    component.onInspectReset();
    expect((component as any).insRotX).toBe(0);
    expect((component as any).insRotY).toBe(0);
  });

  // ── closeInspect con insRaf activo ───────────────────────────────────────

  it('closeInspect() cancela insRaf si hay uno activo', () => {
    spyOn(window, 'cancelAnimationFrame');
    (component as any).insRaf = 42;
    (component as any).closeInspect();
    expect(window.cancelAnimationFrame).toHaveBeenCalledWith(42);
  });
});
