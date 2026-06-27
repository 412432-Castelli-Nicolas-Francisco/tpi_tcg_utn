import { ChangeDetectionStrategy, Component, DestroyRef, NgZone, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '@ngx-translate/core';
import { catchError, interval, of } from 'rxjs';
import { CardService } from '../../../../shared/services/card.service';
import { isPokemonSupertype } from '../../../../shared/models/card.models';
import { HomeService, WeeklyActivePokemonResponse } from '../../home.service';

type CardSlot = 'back-left' | 'back-right' | 'front' | 'exit';

interface SlottedCard {
  readonly code: string;
  readonly title: string;
  readonly imageUrl: string;
  readonly slot: CardSlot;
}

interface CodemonUpdate {
  readonly titleKey: string;
  readonly textKey: string;
}

const ROTATION_MS  = 15_000;
const EXIT_DELAY   = 700;

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

@Component({
  selector: 'app-home-news-section',
  imports: [TranslatePipe],
  templateUrl: './home-news-section.html',
  styleUrl: './home-news-section.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'home-news-section' },
})
export class HomeNewsSectionComponent implements OnInit {
  private readonly cardService = inject(CardService);
  private readonly homeService = inject(HomeService);
  private readonly destroyRef  = inject(DestroyRef);
  private readonly zone        = inject(NgZone);

  private pokemonPool: SlottedCard[] = [];
  private exitTimeoutHandle: any;
  private poolIndex = 3;

  // Fallback visible while the API loads
  readonly cards = signal<SlottedCard[]>([
    { code: 'xy1-25', title: 'Braixen', imageUrl: '/api/cards/xy1-25/image/small', slot: 'back-left'  },
    { code: 'xy1-96', title: 'Xerneas', imageUrl: '/api/cards/xy1-96/image/small', slot: 'front'      },
    { code: 'xy1-42', title: 'Pikachu', imageUrl: '/api/cards/xy1-42/image/small', slot: 'back-right' },
  ]);

  readonly weeklyCard = signal<WeeklyActivePokemonResponse | null>(null);

  readonly updates: readonly CodemonUpdate[] = [
    { titleKey: 'HOME.UPDATE_3_TITLE', textKey: 'HOME.UPDATE_3_TEXT' },
    { titleKey: 'HOME.UPDATE_1_TITLE', textKey: 'HOME.UPDATE_1_TEXT' },
    { titleKey: 'HOME.UPDATE_2_TITLE', textKey: 'HOME.UPDATE_2_TEXT' },
  ];

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => clearTimeout(this.exitTimeoutHandle));

    this.cardService
      .getAllCardsSummary()
      .pipe(catchError(() => of([])), takeUntilDestroyed(this.destroyRef))
      .subscribe(apiCards => {
        const pokemon = apiCards
          .filter(c => isPokemonSupertype(c.supertype))
          .map(c => ({ code: c.id, title: c.name, imageUrl: c.imageSmallUrl, slot: 'back-right' as CardSlot }));

        if (pokemon.length < 4) return;

        this.pokemonPool = shuffle(pokemon);
        this.poolIndex   = 3;

        // Initialize the three visible slots
        this.cards.set([
          { ...this.pokemonPool[0], slot: 'back-left'  },
          { ...this.pokemonPool[1], slot: 'front'      },
          { ...this.pokemonPool[2], slot: 'back-right' },
        ]);

        interval(ROTATION_MS)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe(() => this.advance());
      });

    this.homeService
      .getWeeklyActivePokemon()
      .pipe(catchError(() => of(null)), takeUntilDestroyed(this.destroyRef))
      .subscribe(card => this.weeklyCard.set(card));
  }

  private advance(): void {
    const next = this.pokemonPool[this.poolIndex % this.pokemonPool.length];
    this.poolIndex++;

    // Shift slots: BL→exit, Front→BL, BR→Front, new→BR
    this.cards.update(current =>
      [
        ...current.map(c => {
          if (c.slot === 'back-left')  return { ...c, slot: 'exit'      as CardSlot };
          if (c.slot === 'front')      return { ...c, slot: 'back-left' as CardSlot };
          if (c.slot === 'back-right') return { ...c, slot: 'front'     as CardSlot };
          return c;
        }),
        { ...next, slot: 'back-right' as CardSlot },
      ]
    );

    // Remove the exit card after the CSS transition ends
    this.zone.runOutsideAngular(() => {
      clearTimeout(this.exitTimeoutHandle);
      this.exitTimeoutHandle = setTimeout(() => {
        this.cards.update(cs => cs.filter(c => c.slot !== 'exit'));
      }, EXIT_DELAY);
    });
  }
}
