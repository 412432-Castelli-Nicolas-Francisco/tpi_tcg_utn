import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Card } from '../../../../shared/models/card.models';
import { CardService } from '../../../../shared/services/card.service';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-stadium-zone',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
  template: `
    <section class="stadium-zone" [class.stadium-zone--opponent]="side() === 'opponent'">
      @if (card(); as stadium) {
        <button
          class="stadium-card"
          type="button"
          [attr.aria-label]="('GAME.BOARD.VIEW_STADIUM_DETAILS' | translate) + ' ' + stadium.name"
          (click)="zoomRequested.emit(stadium.id)">
          <img
            class="stadium-card__image"
            [src]="stadium.imageSmallUrl"
            [alt]="stadium.name"
            loading="lazy"
            draggable="false"
          />
          <span class="stadium-card__name">{{ stadium.name }}</span>
          <span class="stadium-card__owner">{{ ownerLabel() }}</span>
        </button>
      } @else {
        <div class="stadium-empty" [class.stadium-empty--loading]="isLoading()">
          <span class="stadium-empty__label">{{ 'GAME.BOARD.STADIUM' | translate }}</span>
          @if (isLoading()) {
            <span class="stadium-empty__hint">...</span>
          }
        </div>
      }
    </section>
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
      height: 100%;
    }

    .stadium-zone {
      width: 100%;
      height: 100%;
      display: grid;
      place-items: center;
      padding: 4px;
      box-sizing: border-box;
    }

    .stadium-card,
    .stadium-empty {
      width: var(--bench-card-w, 100px);
      max-width: calc(100% - 8px);
      aspect-ratio: 2.5 / 3.5;
      border-radius: 8px;
      box-sizing: border-box;
    }

    .stadium-card {
      position: relative;
      display: block;
      padding: 0;
      border: 2px solid rgba(251, 191, 36, .78);
      background: rgba(8, 13, 28, .5);
      box-shadow:
        0 0 0 1px rgba(255, 255, 255, .08) inset,
        0 0 16px rgba(251, 191, 36, .28),
        0 12px 24px rgba(0, 0, 0, .35);
      cursor: pointer;
      overflow: hidden;
      transition: transform .16s ease, border-color .16s ease, box-shadow .16s ease;
      touch-action: manipulation;
    }

    .stadium-card:hover,
    .stadium-card:focus-visible {
      transform: translateY(-3px) scale(1.04);
      border-color: #fde68a;
      box-shadow:
        0 0 0 1px rgba(255, 255, 255, .12) inset,
        0 0 22px rgba(251, 191, 36, .42),
        0 16px 28px rgba(0, 0, 0, .42);
      outline: none;
    }

    .stadium-card__image {
      width: 100%;
      height: 100%;
      display: block;
      object-fit: cover;
      user-select: none;
      -webkit-user-drag: none;
    }

    .stadium-card__name,
    .stadium-card__owner {
      position: absolute;
      left: 50%;
      transform: translateX(-50%);
      max-width: calc(100% - 10px);
      padding: 3px 6px;
      border-radius: 6px;
      background: rgba(7, 10, 22, .78);
      color: #f8fafc;
      text-align: center;
      text-shadow: 0 1px 2px rgba(0, 0, 0, .9);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      pointer-events: none;
    }

    .stadium-card__name {
      bottom: 21px;
      font-size: .58rem;
      font-weight: 900;
    }

    .stadium-card__owner {
      bottom: 4px;
      color: #fde68a;
      font-size: .48rem;
      font-weight: 900;
      letter-spacing: .08em;
      text-transform: uppercase;
    }

    .stadium-empty {
      display: grid;
      place-items: center;
      border: 1.5px dashed rgba(251, 191, 36, .5);
      background:
        linear-gradient(135deg, rgba(255, 255, 255, .06), transparent 42%),
        rgba(8, 13, 28, .22);
      color: rgba(254, 243, 199, .76);
      box-shadow: 0 0 14px rgba(251, 191, 36, .12) inset;
    }

    .stadium-zone--opponent .stadium-empty {
      border-color: rgba(252, 165, 165, .45);
      color: rgba(254, 226, 226, .72);
      box-shadow: 0 0 14px rgba(239, 68, 68, .10) inset;
    }

    .stadium-empty__label {
      max-width: 100%;
      padding: 0 4px;
      font-size: clamp(.5rem, .58vw, .68rem);
      font-weight: 900;
      letter-spacing: .08em;
      text-align: center;
      text-shadow: 0 1px 3px rgba(0, 0, 0, .9);
    }

    .stadium-empty__hint {
      margin-top: -24px;
      font-size: .85rem;
      line-height: 1;
    }
  `],
})
export class StadiumZoneComponent {
  private readonly cardService = inject(CardService);

  readonly cardId = input<string | null>(null);
  readonly side = input<'player' | 'opponent'>('player');
  readonly ownerLabel = input<string>('');
  readonly zoomRequested = output<string>();

  readonly card = signal<Card | null>(null);
  readonly isLoading = signal(false);
  readonly requestedCardId = computed(() => this.cardId());

  constructor() {
    effect((onCleanup) => {
      const id = this.requestedCardId();
      this.card.set(null);

      if (!id) {
        this.isLoading.set(false);
        return;
      }

      this.isLoading.set(true);
      const sub = this.cardService.getCardById(id).subscribe({
        next: (card) => {
          this.card.set(card);
          this.isLoading.set(false);
        },
        error: () => {
          this.card.set(null);
          this.isLoading.set(false);
        },
      });

      onCleanup(() => sub.unsubscribe());
    });
  }
}
