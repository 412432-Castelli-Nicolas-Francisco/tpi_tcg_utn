import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NgStyle } from '@angular/common';
import { ArenaStageComponent } from './arena-stage.component';
import { DeckDiscardComponent } from '../deck-discard/deck-discard.component';
import { HandCountComponent } from '../hand-count/hand-count.component';
import { PrizeStackComponent } from '../prize-stack/prize-stack.component';
import { SettingsMenuComponent } from '../settings-menu/settings-menu.component';

/* Mock cards for hand fan preview */
const MOCK_CARDS = [
  { id: 'xy1-1',  imageSmallUrl: '/api/cards/xy1-1/image/small'  },
  { id: 'xy1-2',  imageSmallUrl: '/api/cards/xy1-2/image/small'  },
  { id: 'xy1-3',  imageSmallUrl: '/api/cards/xy1-3/image/small'  },
  { id: 'xy1-4',  imageSmallUrl: '/api/cards/xy1-4/image/small'  },
  { id: 'xy1-5',  imageSmallUrl: '/api/cards/xy1-5/image/small'  },
  { id: 'xy1-6',  imageSmallUrl: '/api/cards/xy1-6/image/small'  },
  { id: 'xy1-7',  imageSmallUrl: '/api/cards/xy1-7/image/small'  },
];

@Component({
  selector: 'app-preview-arena',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ArenaStageComponent, DeckDiscardComponent, HandCountComponent, PrizeStackComponent, SettingsMenuComponent, NgStyle],
  template: `
    <app-settings-menu
      [open]="showSettings()"
      [gameFinished]="false"
      (close)="showSettings.set(false)"
      (concedeRequested)="showSettings.set(false)"
      (exitRequested)="showSettings.set(false)"
    />
    <app-arena-stage (gearClicked)="showSettings.set(true)">
      <app-prize-stack slot="opp-prizes" side="opponent" [count]="4" />
      <app-prize-stack slot="my-prizes"  side="player"  [count]="6" [canTake]="false" />
      <app-deck-discard slot="opp-deck" side="opponent" [deckSize]="42" [discardPile]="oppDiscard" />
      <app-hand-count   slot="opp-hand-count" [count]="6" />
      <app-deck-discard slot="my-deck"  side="player"   [deckSize]="38" [discardPile]="myDiscard" />

      <!-- Mock hand fan -->
      <div slot="hand" class="preview-hand">
        @for (card of mockCards; track card.id; let i = $index) {
          <div class="preview-card"
               [ngStyle]="{
                 '--i': i,
                 '--n': mockCards.length
               }">
            <img [src]="card.imageSmallUrl" alt="" draggable="false" />
          </div>
        }
      </div>

      <!-- Mock turn pill -->
      <div slot="turn-pill" class="turn-pill">
        <span class="turn-pill__t">Turn 3</span>
        <span class="turn-pill__s">MAIN_PHASE</span>
      </div>
    </app-arena-stage>
  `,
  styles: [`
    .preview-hand {
      display: flex;
      justify-content: center;
      align-items: flex-end;
      height: 130px;
      background: transparent;
    }
    .preview-card {
      margin: 0 -10px;
      transform: translateY(111px);
      transform-origin: center bottom;
      filter: drop-shadow(0 3px 5px rgba(0,0,0,.55));
      transition: transform 200ms ease-out;
    }
    .preview-card:hover {
      transform: translateY(0);
      z-index: 10;
      filter: drop-shadow(0 10px 14px rgba(0,0,0,.65)) brightness(1.06);
    }
    .preview-card img {
      width: 122px; height: auto; min-height: 171px;
      border-radius: 6px; display: block;
      background: linear-gradient(135deg, #1e3a8a 0%, #1e1b4b 100%);
      border: 1.5px solid #fbbf24;
    }

    .turn-pill {
      display: inline-flex; gap: .5rem; align-items: center;
      padding: .3rem .9rem;
      background: rgba(0,0,0,.72);
      border: 1px solid rgba(255,255,255,.12);
      border-radius: 999px;
      font-size: .75rem;
      color: #f0e8d0;
      backdrop-filter: blur(6px);
      white-space: nowrap;
    }
    .turn-pill__t { font-weight: 700; color: #fbbf24; }
    .turn-pill__s { color: #8a8090; letter-spacing: .05em; font-size: .7rem; }
  `],
})
export class PreviewArenaComponent {
  readonly oppDiscard = ['xy1-1'];
  readonly myDiscard = ['xy1-2', 'xy1-3'];
  readonly showSettings = signal(false);
  readonly mockCards = MOCK_CARDS;
}
