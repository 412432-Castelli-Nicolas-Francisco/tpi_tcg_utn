import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

@Component({
  selector: 'app-prize-stack',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button class="stack" type="button" (click)="onClick()" [class.stack--actionable]="canTake()" [attr.aria-label]="'Prize cards: ' + count()">
      <div class="pile">
        @for (i of pileIndexes(); track i) {
          <div class="card-back" [style.--i]="i"></div>
        }
        @if (count() === 0) { <div class="empty">—</div> }
      </div>
      <div class="badge">
        <span class="label">PRIZE</span>
        <span class="count">{{ count() }}</span>
      </div>
    </button>
  `,
  styles: [`
    .stack { background: none; border: 0; padding: 0; cursor: default; display: flex; flex-direction: column; align-items: center; gap: .25rem; color: inherit; }
    .stack--actionable { cursor: pointer; }
    .stack--actionable .pile { animation: pulse 1.4s infinite; }

    .pile { position: relative; width: 56px; height: 80px; }
    .card-back {
      position: absolute; inset: 0;
      width: 56px; height: 80px;
      border-radius: 6px;
      background: var(--prize-back, linear-gradient(135deg, #b91c1c 0%, #7f1d1d 60%, #450a0a 100%));
      border: 2px solid #fbbf24;
      transform: translate(calc(var(--i) * 2px), calc(var(--i) * -2px));
      box-shadow: 0 2px 4px rgba(0,0,0,.4);
    }
    :host(.side--player) .card-back {
      --prize-back: linear-gradient(135deg, #1e3a8a 0%, #1e1b4b 60%, #0f172a 100%);
    }
    .empty { width: 56px; height: 80px; display: flex; align-items: center; justify-content: center; color: #6b7280; border: 1px dashed #4b5563; border-radius: 6px; }

    .badge { display: flex; flex-direction: column; align-items: center; padding: 2px 8px; background: rgba(0,0,0,.6); border: 1px solid var(--cta-yellow); border-radius: 4px; color: var(--cta-yellow); line-height: 1; }
    .label { font-size: .55rem; font-weight: 700; letter-spacing: .1em; }
    .count { font-size: 1.4rem; font-weight: 800; }

    @keyframes pulse {
      0%, 100% { filter: brightness(1); }
      50% { filter: brightness(1.4) drop-shadow(0 0 8px var(--cta-yellow)); }
    }
  `],
  host: { class: 'block', '[class.side--player]': 'side() === "player"', '[class.side--opponent]': 'side() === "opponent"' },
})
export class PrizeStackComponent {
  readonly count = input<number>(0);
  readonly canTake = input<boolean>(false);
  readonly side = input<'player' | 'opponent'>('opponent');
  readonly takePrize = output<void>();

  readonly pileIndexes = computed(() => {
    const n = this.count();
    return Array.from({ length: Math.min(n, 6) }, (_, i) => i);
  });

  onClick(): void {
    if (this.canTake()) this.takePrize.emit();
  }
}
