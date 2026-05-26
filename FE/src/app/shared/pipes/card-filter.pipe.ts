import { Pipe, PipeTransform } from '@angular/core';
import { Card } from '../models/card.models';

@Pipe({
  name: 'cardFilter',
})
export class CardFilterPipe implements PipeTransform {
  transform(cards: Card[], term: string, type: string, rarity: string): Card[] {
    const normalizedTerm = term.trim().toLowerCase();

    return cards.filter(card => {
      if (normalizedTerm && !card.name.toLowerCase().includes(normalizedTerm)) return false;
      if (type !== 'ALL' && card.supertype !== type) return false;
      if (rarity !== 'ALL' && card.rarity !== rarity) return false;
      return true;
    });
  }
}
