import { CardFilterPipe } from './card-filter.pipe';
import { Card } from '../models/card.models';

function makeCard(overrides: Partial<Card>): Card {
  return {
    id: 'c1',
    name: 'Pikachu',
    supertype: 'Pokémon',
    rarity: 'Common',
    imageSmallUrl: '',
    imageLargeUrl: '',
    ...overrides,
  };
}

describe('CardFilterPipe', () => {
  let pipe: CardFilterPipe;

  const cards: Card[] = [
    makeCard({ id: '1', name: 'Pikachu', supertype: 'Pokémon', rarity: 'Common' }),
    makeCard({ id: '2', name: 'Charizard', supertype: 'Pokémon', rarity: 'Rare' }),
    makeCard({ id: '3', name: 'Potion', supertype: 'Trainer', rarity: 'Common' }),
    makeCard({ id: '4', name: 'Fire Energy', supertype: 'Energy', rarity: 'Common' }),
  ];

  beforeEach(() => { pipe = new CardFilterPipe(); });

  it('returns all cards when no filters are active', () => {
    expect(pipe.transform(cards, '', 'ALL', 'ALL').length).toBe(4);
  });

  it('filters by name term (case insensitive)', () => {
    const result = pipe.transform(cards, 'pika', 'ALL', 'ALL');
    expect(result.length).toBe(1);
    expect(result[0].name).toBe('Pikachu');
  });

  it('filters by supertype', () => {
    const result = pipe.transform(cards, '', 'Trainer', 'ALL');
    expect(result.length).toBe(1);
    expect(result[0].name).toBe('Potion');
  });

  it('filters by rarity', () => {
    const result = pipe.transform(cards, '', 'ALL', 'Rare');
    expect(result.length).toBe(1);
    expect(result[0].name).toBe('Charizard');
  });

  it('combines name + type + rarity filters', () => {
    const result = pipe.transform(cards, 'pika', 'Pokémon', 'Common');
    expect(result.length).toBe(1);
    expect(result[0].name).toBe('Pikachu');
  });

  it('returns empty when no cards match', () => {
    const result = pipe.transform(cards, 'nonexistent', 'ALL', 'ALL');
    expect(result.length).toBe(0);
  });

  it('trims whitespace from search term', () => {
    const result = pipe.transform(cards, '  pikachu  ', 'ALL', 'ALL');
    expect(result.length).toBe(1);
  });
});
