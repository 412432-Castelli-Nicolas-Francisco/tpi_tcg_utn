import { getStarterDeckType, getDeckImage, CUSTOM_DECK_IMAGES } from './deck-image.util';
import { DeckListItem } from '../models/card.models';

function makeDeck(overrides: Partial<DeckListItem>): DeckListItem {
  return {
    id: 1,
    name: 'My Deck',
    isStarter: false,
    isValid: true,
    cardCount: 20,
    ...overrides,
  } as DeckListItem;
}

describe('getStarterDeckType', () => {
  it('returns null for non-starter decks', () => {
    expect(getStarterDeckType(makeDeck({ isStarter: false }))).toBeNull();
  });

  it('returns fire for deck containing "fire"', () => {
    expect(getStarterDeckType(makeDeck({ isStarter: true, name: 'Fire Blast' }))).toBe('fire');
  });

  it('returns fire for deck containing "fuego"', () => {
    expect(getStarterDeckType(makeDeck({ isStarter: true, name: 'Mazo Fuego' }))).toBe('fire');
  });

  it('returns grass for deck containing "grass"', () => {
    expect(getStarterDeckType(makeDeck({ isStarter: true, name: 'Grass Starter' }))).toBe('grass');
  });

  it('returns grass for deck containing "planta"', () => {
    expect(getStarterDeckType(makeDeck({ isStarter: true, name: 'Mazo Planta' }))).toBe('grass');
  });

  it('returns water for deck containing "water"', () => {
    expect(getStarterDeckType(makeDeck({ isStarter: true, name: 'Water Flow' }))).toBe('water');
  });

  it('returns water for deck containing "agua"', () => {
    expect(getStarterDeckType(makeDeck({ isStarter: true, name: 'Mazo Agua' }))).toBe('water');
  });

  it('returns null for starter with unknown name', () => {
    expect(getStarterDeckType(makeDeck({ isStarter: true, name: 'Mystery Deck' }))).toBeNull();
  });
});

describe('getDeckImage', () => {
  it('returns starter image for fire starter deck', () => {
    const deck = makeDeck({ isStarter: true, name: 'Fire' });
    expect(getDeckImage(deck)).toBe('/decks/starter-fire.webp');
  });

  it('returns starter image for grass starter deck', () => {
    const deck = makeDeck({ isStarter: true, name: 'Grass' });
    expect(getDeckImage(deck)).toBe('/decks/starter-grass.webp');
  });

  it('returns starter image for water starter deck', () => {
    const deck = makeDeck({ isStarter: true, name: 'Water' });
    expect(getDeckImage(deck)).toBe('/decks/starter-water.webp');
  });

  it('returns a custom image for non-starter deck', () => {
    const deck = makeDeck({ id: 0, isStarter: false });
    expect(getDeckImage(deck)).toBe(CUSTOM_DECK_IMAGES[0 % CUSTOM_DECK_IMAGES.length]);
  });

  it('cycles through custom images by deck id', () => {
    for (let i = 0; i < 8; i++) {
      const deck = makeDeck({ id: i, isStarter: false });
      expect(getDeckImage(deck)).toBe(CUSTOM_DECK_IMAGES[i % CUSTOM_DECK_IMAGES.length]);
    }
  });
});
