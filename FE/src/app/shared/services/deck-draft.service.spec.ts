import { TestBed } from '@angular/core/testing';
import { DeckDraftService } from './deck-draft.service';

describe('DeckDraftService', () => {
  let service: DeckDraftService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(DeckDraftService);
  });

  afterEach(() => localStorage.clear());

  it('has() returns false when no draft saved', () => {
    expect(service.has()).toBe(false);
  });

  it('load() returns null when nothing saved', () => {
    expect(service.load()).toBeNull();
  });

  it('save() persists draft and has() returns true', () => {
    service.save('My Deck', 'A description', []);
    expect(service.has()).toBe(true);
  });

  it('load() returns saved draft', () => {
    const cards = [{ cardId: 'abc', quantity: 2 }] as any;
    service.save('Fire', 'Hot deck', cards);
    const draft = service.load();
    expect(draft).toBeTruthy();
    expect(draft!.name).toBe('Fire');
    expect(draft!.description).toBe('Hot deck');
    expect(draft!.cards.length).toBe(1);
  });

  it('clear() removes draft', () => {
    service.save('X', '', []);
    service.clear();
    expect(service.has()).toBe(false);
    expect(service.load()).toBeNull();
  });

  it('load() returns null when localStorage contains invalid JSON', () => {
    localStorage.setItem('deck_draft', 'INVALID');
    expect(service.load()).toBeNull();
  });
});
