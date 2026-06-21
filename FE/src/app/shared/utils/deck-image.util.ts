import { DeckListItem } from '../models/card.models';

export type StarterDeckType = 'fire' | 'grass' | 'water';

export const CUSTOM_DECK_IMAGES = [
  '/decks/custom-1.webp',
  '/decks/custom-b2.webp',
  '/decks/custom-b3.webp',
  '/decks/custom-b4.webp',
] as const;

export function getStarterDeckType(deck: DeckListItem): StarterDeckType | null {
  if (!deck.isStarter) return null;
  const name = deck.name.toLocaleLowerCase();
  if (name.includes('fire')  || name.includes('fuego'))  return 'fire';
  if (name.includes('grass') || name.includes('planta')) return 'grass';
  if (name.includes('water') || name.includes('agua'))   return 'water';
  return null;
}

export function getDeckImage(deck: DeckListItem): string {
  const starterType = getStarterDeckType(deck);
  if (starterType) return `/decks/starter-${starterType}.webp`;
  return CUSTOM_DECK_IMAGES[deck.id % CUSTOM_DECK_IMAGES.length];
}
