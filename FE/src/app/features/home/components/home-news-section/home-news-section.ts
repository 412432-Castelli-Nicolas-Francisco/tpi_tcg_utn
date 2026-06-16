import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '@ngx-translate/core';
import { catchError, of } from 'rxjs';
import { CardService } from '../../../../shared/services/card.service';
import { HomeService, WeeklyActivePokemonResponse } from '../../home.service';

interface IntroSlide {
  readonly title: string;
  readonly code: string;
  readonly imageUrl: string;
}

interface CodemonUpdate {
  readonly titleKey: string;
  readonly textKey: string;
}

@Component({
  selector: 'app-home-news-section',
  imports: [TranslatePipe],
  templateUrl: './home-news-section.html',
  styleUrl: './home-news-section.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'home-news-section' },
})
export class HomeNewsSection implements OnInit {
  private readonly cardService = inject(CardService);
  private readonly homeService = inject(HomeService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly fallbackIntroSlides: readonly IntroSlide[] = [
    {
      title: 'Braixen',
      code: 'XY1-25',
      imageUrl: '/api/cards/xy1-25/image/small',
    },
    {
      title: 'Xerneas',
      code: 'XY1-96',
      imageUrl: '/api/cards/xy1-96/image/small',
    },
    {
      title: 'Pikachu',
      code: 'XY1-42',
      imageUrl: '/api/cards/xy1-42/image/small',
    },
  ];

  readonly introSlides = signal(this.fallbackIntroSlides);
  readonly weeklyCard = signal<WeeklyActivePokemonResponse | null>(null);

  readonly updates: readonly CodemonUpdate[] = [
    { titleKey: 'HOME.UPDATE_1_TITLE', textKey: 'HOME.UPDATE_1_TEXT' },
    { titleKey: 'HOME.UPDATE_2_TITLE', textKey: 'HOME.UPDATE_2_TEXT' },
    { titleKey: 'HOME.UPDATE_3_TITLE', textKey: 'HOME.UPDATE_3_TEXT' },
  ];

  ngOnInit(): void {
    this.cardService
      .getAllCardsSummary()
      .pipe(
        catchError(() => of([])),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(cards => {
        if (!cards.length) return;
        const byId = new Map(cards.map(card => [card.id, card]));
        this.introSlides.set(
          this.fallbackIntroSlides.map(slide => {
            const id = slide.code.toLowerCase();
            const card = byId.get(id);
            return {
              ...slide,
              imageUrl: (card as { imageSmallUrl?: string } | undefined)?.imageSmallUrl || slide.imageUrl,
            };
          })
        );
      });

    this.homeService
      .getWeeklyActivePokemon()
      .pipe(
        catchError(() => of(null)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(card => this.weeklyCard.set(card));
  }
}
