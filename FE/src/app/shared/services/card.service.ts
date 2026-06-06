import { Injectable, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { HttpClient } from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { delay, map } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { Card } from '../models/card.models';

export interface CardPage {
  content: Card[];
  totalElements: number;
  totalPages: number;
}

export const MOCK_CARDS: Card[] = [
  {
    id: 'xy1-1',
    name: 'Venusaur-EX',
    supertype: 'Pokemon',
    subtypes: ['Basic', 'EX'],
    rarity: 'Ultra Rare',
    hp: 180,
    types: ['Grass'],
    attacks: [
      {
        name: 'Poison Impact',
        cost: ['Grass', 'Colorless', 'Colorless'],
        convertedEnergyCost: 3,
        damage: '60',
        text: "Your opponent's Active Pokemon is now Poisoned."
      }
    ],
    weaknesses: [{ type: 'Fire', value: '×2' }],
    resistances: [],
    abilities: [],
    imageSmallUrl: 'https://images.pokemontcg.io/xy1/1.png',
    imageLargeUrl: 'https://images.pokemontcg.io/xy1/1_hires.png'
  },
  {
    id: 'xy1-2',
    name: 'M Venusaur-EX',
    supertype: 'Pokemon',
    subtypes: ['MEGA', 'EX'],
    rarity: 'Ultra Rare',
    hp: 230,
    types: ['Grass'],
    evolvesFrom: 'Venusaur-EX',
    attacks: [
      {
        name: 'Crisis Vine',
        cost: ['Grass', 'Grass', 'Grass', 'Colorless'],
        convertedEnergyCost: 4,
        damage: '120',
        text: "Your opponent's Active Pokemon is now Paralyzed and Poisoned."
      }
    ],
    weaknesses: [{ type: 'Fire', value: '×2' }],
    resistances: [],
    abilities: [],
    imageSmallUrl: 'https://images.pokemontcg.io/xy1/2.png',
    imageLargeUrl: 'https://images.pokemontcg.io/xy1/2_hires.png'
  },
  {
    id: 'xy1-11',
    name: 'Charizard-EX',
    supertype: 'Pokemon',
    subtypes: ['Basic', 'EX'],
    rarity: 'Ultra Rare',
    hp: 180,
    types: ['Fire'],
    attacks: [
      {
        name: 'Wing Attack',
        cost: ['Fire', 'Colorless', 'Colorless'],
        convertedEnergyCost: 3,
        damage: '60',
        text: ''
      }
    ],
    weaknesses: [{ type: 'Water', value: '×2' }],
    resistances: [],
    abilities: [],
    imageSmallUrl: 'https://images.pokemontcg.io/xy1/11.png',
    imageLargeUrl: 'https://images.pokemontcg.io/xy1/11_hires.png'
  },
  {
    id: 'xy1-12',
    name: 'M Charizard-EX',
    supertype: 'Pokemon',
    subtypes: ['MEGA', 'EX'],
    rarity: 'Ultra Rare',
    hp: 230,
    types: ['Fire'],
    evolvesFrom: 'Charizard-EX',
    attacks: [
      {
        name: 'Wild Blaze',
        cost: ['Fire', 'Fire', 'Colorless', 'Colorless'],
        convertedEnergyCost: 4,
        damage: '300',
        text: 'Discard 2 Energy attached to this Pokemon.'
      }
    ],
    weaknesses: [{ type: 'Water', value: '×2' }],
    resistances: [],
    abilities: [],
    imageSmallUrl: 'https://images.pokemontcg.io/xy1/12.png',
    imageLargeUrl: 'https://images.pokemontcg.io/xy1/12_hires.png'
  },
  {
    id: 'xy1-21',
    name: 'Blastoise-EX',
    supertype: 'Pokemon',
    subtypes: ['Basic', 'EX'],
    rarity: 'Ultra Rare',
    hp: 180,
    types: ['Water'],
    attacks: [
      {
        name: 'Rapid Spin',
        cost: ['Water', 'Colorless', 'Colorless'],
        convertedEnergyCost: 3,
        damage: '60',
        text: 'Switch this Pokemon with 1 of your Benched Pokemon.'
      }
    ],
    weaknesses: [{ type: 'Grass', value: '×2' }],
    resistances: [],
    abilities: [],
    imageSmallUrl: 'https://images.pokemontcg.io/xy1/21.png',
    imageLargeUrl: 'https://images.pokemontcg.io/xy1/21_hires.png'
  },
  {
    id: 'xy1-22',
    name: 'M Blastoise-EX',
    supertype: 'Pokemon',
    subtypes: ['MEGA', 'EX'],
    rarity: 'Ultra Rare',
    hp: 220,
    types: ['Water'],
    evolvesFrom: 'Blastoise-EX',
    attacks: [
      {
        name: 'Hydro Bombard',
        cost: ['Water', 'Water', 'Water', 'Colorless'],
        convertedEnergyCost: 4,
        damage: '120',
        text: "Does 30 damage to 2 of your opponent's Benched Pokemon."
      }
    ],
    weaknesses: [{ type: 'Grass', value: '×2' }],
    resistances: [],
    abilities: [],
    imageSmallUrl: 'https://images.pokemontcg.io/xy1/22.png',
    imageLargeUrl: 'https://images.pokemontcg.io/xy1/22_hires.png'
  },
  {
    id: 'xy1-31',
    name: 'Raichu',
    supertype: 'Pokemon',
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
        damage: '20×',
        text: 'Does 20 damage times the number of your Benched Pokemon.'
      }
    ],
    weaknesses: [{ type: 'Fighting', value: '×2' }],
    resistances: [{ type: 'Metal', value: '-20' }],
    abilities: [],
    imageSmallUrl: 'https://images.pokemontcg.io/xy1/31.png',
    imageLargeUrl: 'https://images.pokemontcg.io/xy1/31_hires.png'
  },
  {
    id: 'xy1-40',
    name: 'Pikachu',
    supertype: 'Pokemon',
    subtypes: ['Basic'],
    rarity: 'Common',
    hp: 60,
    types: ['Lightning'],
    attacks: [
      {
        name: 'Gnaw',
        cost: ['Colorless'],
        convertedEnergyCost: 1,
        damage: '10',
        text: ''
      }
    ],
    weaknesses: [{ type: 'Fighting', value: '×2' }],
    resistances: [{ type: 'Metal', value: '-20' }],
    abilities: [],
    imageSmallUrl: 'https://images.pokemontcg.io/xy1/40.png',
    imageLargeUrl: 'https://images.pokemontcg.io/xy1/40_hires.png'
  },
  {
    id: 'xy1-41',
    name: 'Nidoran♂',
    supertype: 'Pokemon',
    subtypes: ['Basic'],
    rarity: 'Common',
    hp: 60,
    types: ['Psychic'],
    attacks: [
      {
        name: 'Peck',
        cost: ['Colorless'],
        convertedEnergyCost: 1,
        damage: '10',
        text: ''
      }
    ],
    weaknesses: [{ type: 'Psychic', value: '×2' }],
    resistances: [],
    abilities: [],
    imageSmallUrl: 'https://images.pokemontcg.io/xy1/41.png',
    imageLargeUrl: 'https://images.pokemontcg.io/xy1/41_hires.png'
  },
  {
    id: 'xy1-42',
    name: 'Nidorino',
    supertype: 'Pokemon',
    subtypes: ['Stage 1'],
    rarity: 'Uncommon',
    hp: 90,
    types: ['Psychic'],
    evolvesFrom: 'Nidoran♂',
    attacks: [
      {
        name: 'Horn Attack',
        cost: ['Psychic', 'Colorless'],
        convertedEnergyCost: 2,
        damage: '30',
        text: ''
      }
    ],
    weaknesses: [{ type: 'Psychic', value: '×2' }],
    resistances: [],
    abilities: [],
    imageSmallUrl: 'https://images.pokemontcg.io/xy1/42.png',
    imageLargeUrl: 'https://images.pokemontcg.io/xy1/42_hires.png'
  },
  {
    id: 'xy1-50',
    name: 'Machop',
    supertype: 'Pokemon',
    subtypes: ['Basic'],
    rarity: 'Common',
    hp: 70,
    types: ['Fighting'],
    attacks: [
      {
        name: 'Low Kick',
        cost: ['Fighting'],
        convertedEnergyCost: 1,
        damage: '20',
        text: ''
      }
    ],
    weaknesses: [{ type: 'Psychic', value: '×2' }],
    resistances: [],
    abilities: [],
    imageSmallUrl: 'https://images.pokemontcg.io/xy1/50.png',
    imageLargeUrl: 'https://images.pokemontcg.io/xy1/50_hires.png'
  },
  {
    id: 'xy1-60',
    name: 'Geodude',
    supertype: 'Pokemon',
    subtypes: ['Basic'],
    rarity: 'Common',
    hp: 60,
    types: ['Fighting'],
    attacks: [
      {
        name: 'Rock Throw',
        cost: ['Fighting', 'Colorless'],
        convertedEnergyCost: 2,
        damage: '30',
        text: ''
      }
    ],
    weaknesses: [{ type: 'Grass', value: '×2' }],
    resistances: [],
    abilities: [],
    imageSmallUrl: 'https://images.pokemontcg.io/xy1/60.png',
    imageLargeUrl: 'https://images.pokemontcg.io/xy1/60_hires.png'
  },
  {
    id: 'xy1-70',
    name: 'Pidgey',
    supertype: 'Pokemon',
    subtypes: ['Basic'],
    rarity: 'Common',
    hp: 50,
    types: ['Colorless'],
    attacks: [
      {
        name: 'Gust',
        cost: ['Colorless'],
        convertedEnergyCost: 1,
        damage: '10',
        text: ''
      }
    ],
    weaknesses: [{ type: 'Lightning', value: '×2' }],
    resistances: [{ type: 'Fighting', value: '-20' }],
    abilities: [],
    imageSmallUrl: 'https://images.pokemontcg.io/xy1/70.png',
    imageLargeUrl: 'https://images.pokemontcg.io/xy1/70_hires.png'
  },
  {
    id: 'xy1-80',
    name: 'Rattata',
    supertype: 'Pokemon',
    subtypes: ['Basic'],
    rarity: 'Common',
    hp: 30,
    types: ['Colorless'],
    attacks: [
      {
        name: 'Gnaw',
        cost: ['Colorless'],
        convertedEnergyCost: 1,
        damage: '10',
        text: ''
      }
    ],
    weaknesses: [{ type: 'Fighting', value: '×2' }],
    resistances: [],
    abilities: [],
    imageSmallUrl: 'https://images.pokemontcg.io/xy1/80.png',
    imageLargeUrl: 'https://images.pokemontcg.io/xy1/80_hires.png'
  },
  {
    id: 'xy1-90',
    name: 'Professor Sycamore',
    supertype: 'Trainer',
    subtypes: ['Supporter'],
    rarity: 'Uncommon',
    imageSmallUrl: 'https://images.pokemontcg.io/xy1/90.png',
    imageLargeUrl: 'https://images.pokemontcg.io/xy1/90_hires.png'
  },
  {
    id: 'xy1-91',
    name: 'Shauna',
    supertype: 'Trainer',
    subtypes: ['Supporter'],
    rarity: 'Uncommon',
    imageSmallUrl: 'https://images.pokemontcg.io/xy1/91.png',
    imageLargeUrl: 'https://images.pokemontcg.io/xy1/91_hires.png'
  },
  {
    id: 'xy1-92',
    name: 'Tierno',
    supertype: 'Trainer',
    subtypes: ['Supporter'],
    rarity: 'Uncommon',
    imageSmallUrl: 'https://images.pokemontcg.io/xy1/92.png',
    imageLargeUrl: 'https://images.pokemontcg.io/xy1/92_hires.png'
  },
  {
    id: 'xy1-93',
    name: 'Pokemon Center Lady',
    supertype: 'Trainer',
    subtypes: ['Supporter'],
    rarity: 'Uncommon',
    imageSmallUrl: 'https://images.pokemontcg.io/xy1/93.png',
    imageLargeUrl: 'https://images.pokemontcg.io/xy1/93_hires.png'
  },
  {
    id: 'xy1-96',
    name: 'Fire Energy',
    supertype: 'Energy',
    subtypes: ['Basic'],
    rarity: 'Common',
    imageSmallUrl: 'https://images.pokemontcg.io/xy1/96.png',
    imageLargeUrl: 'https://images.pokemontcg.io/xy1/96_hires.png'
  },
  {
    id: 'xy1-97',
    name: 'Water Energy',
    supertype: 'Energy',
    subtypes: ['Basic'],
    rarity: 'Common',
    imageSmallUrl: 'https://images.pokemontcg.io/xy1/97.png',
    imageLargeUrl: 'https://images.pokemontcg.io/xy1/97_hires.png'
  },
  {
    id: 'xy1-98',
    name: 'Grass Energy',
    supertype: 'Energy',
    subtypes: ['Basic'],
    rarity: 'Common',
    imageSmallUrl: 'https://images.pokemontcg.io/xy1/98.png',
    imageLargeUrl: 'https://images.pokemontcg.io/xy1/98_hires.png'
  },
  {
    id: 'xy1-99',
    name: 'Lightning Energy',
    supertype: 'Energy',
    subtypes: ['Basic'],
    rarity: 'Common',
    imageSmallUrl: 'https://images.pokemontcg.io/xy1/99.png',
    imageLargeUrl: 'https://images.pokemontcg.io/xy1/99_hires.png'
  },
  {
    id: 'xy1-100',
    name: 'Psychic Energy',
    supertype: 'Energy',
    subtypes: ['Basic'],
    rarity: 'Common',
    imageSmallUrl: 'https://images.pokemontcg.io/xy1/100.png',
    imageLargeUrl: 'https://images.pokemontcg.io/xy1/100_hires.png'
  },
  {
    id: 'xy1-101',
    name: 'Fighting Energy',
    supertype: 'Energy',
    subtypes: ['Basic'],
    rarity: 'Common',
    imageSmallUrl: 'https://images.pokemontcg.io/xy1/101.png',
    imageLargeUrl: 'https://images.pokemontcg.io/xy1/101_hires.png'
  }
];

@Injectable({ providedIn: 'root' })
export class CardService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/cards`;

  getAllCards(): Observable<Card[]> {
    if (environment.useMocks) {
      return of([...MOCK_CARDS]).pipe(delay(environment.mockDelayMs));
    }
    return this.http
      .get<CardPage>(`${this.apiUrl}?size=500`)
      .pipe(map(page => page.content));
  }

  getCardsPage(page: number, size: number, name?: string, supertype?: string, rarity?: string): Observable<CardPage> {
    if (environment.useMocks) {
      let filtered = [...MOCK_CARDS];
      if (name) filtered = filtered.filter(c => c.name.toLowerCase().includes(name.toLowerCase()));
      if (supertype && supertype !== 'ALL') filtered = filtered.filter(c => c.supertype === supertype);
      if (rarity && rarity !== 'ALL') filtered = filtered.filter(c => c.rarity === rarity);
      const start = page * size;
      const content = filtered.slice(start, start + size);
      return of({ content, totalElements: filtered.length, totalPages: Math.ceil(filtered.length / size) })
        .pipe(delay(environment.mockDelayMs));
    }
    let url = `${this.apiUrl}?page=${page}&size=${size}`;
    if (name) url += `&name=${encodeURIComponent(name)}`;
    if (supertype && supertype !== 'ALL') url += `&supertype=${encodeURIComponent(supertype)}`;
    if (rarity && rarity !== 'ALL') url += `&rarity=${encodeURIComponent(rarity)}`;
    return this.http.get<CardPage>(url);
  }

  getCardById(id: string): Observable<Card> {
    if (environment.useMocks) {
      const card = MOCK_CARDS.find(item => item.id === id);
      if (!card) {
        return throwError(() => new HttpErrorResponse({
          status: 404,
          statusText: 'Not Found',
          error: { message: 'CARD_NOT_FOUND' },
        })).pipe(delay(environment.mockDelayMs));
      }
      return of({ ...card }).pipe(delay(environment.mockDelayMs));
    }
    return this.http.get<Card>(`${this.apiUrl}/${id}`);
  }
}
