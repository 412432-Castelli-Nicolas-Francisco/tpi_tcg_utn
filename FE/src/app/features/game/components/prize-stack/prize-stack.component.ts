import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';

@Component({
  selector: 'app-prize-stack',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      class="stack"
      type="button"
      (click)="onClick()"
      [class.stack--actionable]="canTake()"
      [attr.data-tooltip]="prizeTooltip()"
      [attr.aria-label]="prizeTooltip()">
      <div class="badge">
        <span class="label">PRIZE</span>
        <span class="count">{{ count() }}</span>
      </div>
      <div class="pile">
        @for (i of pileIndexes(); track i) {
          <div class="card-back" [class.leaving]="leavingIndex() === i" [style.--i]="i">
            <img src="/card-back.svg" alt="" aria-hidden="true">
          </div>
        }
        @if (count() === 0) { <div class="empty">—</div> }
      </div>
    </button>
  `,
  styles: [`
    .stack { position: relative; background: none; border: 0; padding: 0; cursor: default; display: flex; flex-direction: column; align-items: center; gap: 2px; color: inherit; }
    .stack--actionable { cursor: pointer; }
    .stack--actionable .pile { animation: pulse 1.4s infinite; }
    .stack::after {
      content: attr(data-tooltip);
      position: absolute;
      left: 50%;
      bottom: calc(100% + 8px);
      width: max-content;
      max-width: 210px;
      transform: translate(-50%, 8px);
      padding: 6px 8px;
      border: 1px solid rgba(251, 191, 36, .65);
      border-radius: 6px;
      background: rgba(8, 13, 28, .96);
      color: #f8fafc;
      font-size: .64rem;
      font-weight: 800;
      line-height: 1.25;
      text-align: center;
      box-shadow: 0 10px 24px rgba(0,0,0,.55), 0 0 12px rgba(251,191,36,.18);
      opacity: 0;
      pointer-events: none;
      transition: opacity .14s ease, transform .14s ease;
      white-space: normal;
      z-index: 30;
    }
    :host(.side--opponent) .stack::after {
      top: calc(100% + 8px);
      bottom: auto;
      transform: translate(-50%, -8px);
    }
    .stack:hover::after,
    .stack:focus-visible::after {
      opacity: 1;
      transform: translate(-50%, 0);
    }

    .pile {
      position: relative;
      width: calc(var(--resource-card-w, 56px) + 60px);
      height: calc(var(--resource-card-w, 56px) * 1.43);
    }
    .card-back {
      position: absolute; top: 0; left: 0;
      width: var(--resource-card-w, 56px);
      height: calc(var(--resource-card-w, 56px) * 1.43);
      border-radius: 8px;
      background: var(--prize-back, linear-gradient(135deg, #1a1c2e, #0a0a14));
      border: 2px solid #c9a227;
      transform: translateX(calc(var(--i) * 12px));
      animation: prize-spread 600ms ease-out both;
      box-shadow: 0 4px 10px rgba(0,0,0,.45);
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }
    .card-back img {
      width: calc(var(--resource-card-w, 56px) * .78);
      height: calc(var(--resource-card-w, 56px) * .78);
      object-fit: contain;
      pointer-events: none;
    }
    .card-back.leaving { animation: prize-leave 500ms ease-out forwards; z-index: 10; }
    :host(.side--player) .card-back {
      --prize-back: linear-gradient(135deg, #1e3a8a 0%, #1e1b4b 60%, #0f172a 100%);
    }
    :host(.side--opponent) .card-back {
      --prize-back: linear-gradient(135deg, #7f1d1d 0%, #450a0a 60%, #1a0a0a 100%);
    }
    .empty {
      width: var(--resource-card-w, 56px);
      height: calc(var(--resource-card-w, 56px) * 1.43);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #6b7280;
      border: 1px dashed #4b5563;
      border-radius: 6px;
    }

    .badge { display: flex; flex-direction: column; align-items: center; padding: 2px 8px; background: rgba(0,0,0,.6); border: 1px solid var(--cta-yellow); border-radius: 4px; color: var(--cta-yellow); line-height: 1; }
    .label { font-size: .55rem; font-weight: 700; letter-spacing: .1em; }
    .count { font-size: 1.4rem; font-weight: 800; }

    @keyframes pulse {
      0%, 100% { filter: brightness(1); }
      50% { filter: brightness(1.4) drop-shadow(0 0 8px var(--cta-yellow)); }
    }
    @keyframes prize-spread {
      from { transform: translateX(0); }
      to { transform: translateX(calc(var(--i) * 12px)); }
    }
    @keyframes prize-leave {
      to { transform: translateX(60px) translateY(-40px); opacity: 0; }
    }
  `],
  host: { class: 'block', '[class.side--player]': 'side() === "player"', '[class.side--opponent]': 'side() === "opponent"' },
})
export class PrizeStackComponent {
  readonly count = input<number>(0);
  readonly canTake = input<boolean>(false);
  readonly side = input<'player' | 'opponent'>('opponent');
  readonly takePrize = output<void>();
  readonly leavingIndex = signal<number>(-1);

  readonly pileIndexes = computed(() => {
    const visibleCount = Math.min(this.count(), 6);
    const indexes = Array.from({ length: visibleCount }, (_, i) => i);
    const leaving = this.leavingIndex();

    if (leaving >= visibleCount && leaving < 6) {
      indexes.push(leaving);
    }

    return indexes;
  });

  constructor() {
    let prev = this.count();

    effect(() => {
      const current = this.count();

      if (current < prev) {
        this.leavingIndex.set(prev - 1);
        setTimeout(() => this.leavingIndex.set(-1), 500);
      }

      prev = current;
    });
  }

  onClick(): void {
    if (this.canTake()) this.takePrize.emit();
  }

  prizeTooltip(): string {
    if (this.canTake()) return `Tomar carta de premio · ${this.count()} restante(s)`;
    return `Cartas de premio · ${this.count()} restante(s)`;
  }
}
