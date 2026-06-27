import { Injectable } from '@angular/core';
import { DeckCardEntry } from '../models/card.models';

interface DeckDraft {
  name: string;
  description: string;
  cards: DeckCardEntry[];
}

@Injectable({ providedIn: 'root' })
export class DeckDraftService {
  private readonly KEY = 'deck_draft';

  save(name: string, description: string, cards: DeckCardEntry[]): void {
    localStorage.setItem(this.KEY, JSON.stringify({ name, description, cards }));
  }

  load(): DeckDraft | null {
    try {
      const raw = localStorage.getItem(this.KEY);
      return raw ? (JSON.parse(raw) as DeckDraft) : null;
    } catch {
      return null;
    }
  }

  has(): boolean {
    return localStorage.getItem(this.KEY) !== null;
  }

  clear(): void {
    localStorage.removeItem(this.KEY);
  }
}
