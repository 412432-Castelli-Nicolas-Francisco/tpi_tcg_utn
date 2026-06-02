import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-hand-count',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="stack-wrap"
      [attr.data-tooltip]="handTooltip()"
      [attr.aria-label]="handTooltip()">
      <div class="card-window">
        <div class="card-stack">
          @for (i of cardIndices(); track i) {
            <div class="card-back">
              <img src="/card-back.svg" alt="" aria-hidden="true">
            </div>
          }
        </div>
      </div>
      @if (count() > 0) {
        <span class="badge">{{ count() }}</span>
      }
    </div>
  `,
  styles: [`
    :host { display: inline-flex; pointer-events: none; }

    .stack-wrap {
      position: relative;
      display: inline-flex;
      align-items: flex-start;
      /* Match the player's hand peek (~0.59 × card width visible) so the
         opponent's cards mirror the player's hand at the top edge. */
      height: calc(var(--hand-card-w, 122px) * .59);
      overflow: visible;
    }
    .stack-wrap::after {
      content: attr(data-tooltip);
      position: absolute;
      left: 50%;
      top: calc(100% + 8px);
      width: max-content;
      max-width: 210px;
      transform: translate(-50%, -8px);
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
    .stack-wrap:hover::after {
      opacity: 1;
      transform: translate(-50%, 0);
    }

    .card-stack {
      display: flex;
      align-items: flex-start;
      padding: 0 .5rem;
      /* card height = card_w × 1.4; translateY = -(1.4 − 0.59)w = -0.81w
         leaves a 0.59w peek visible at the top, mirroring the player. */
      transform: translateY(calc(var(--hand-card-w, 122px) * -.81));
    }
    .card-window {
      height: calc(var(--hand-card-w, 122px) * .59);
      overflow: hidden;
    }

    .card-back {
      width: var(--hand-card-w, 122px);
      aspect-ratio: 2.5/3.5;
      border-radius: 6px;
      flex-shrink: 0;
      margin-left: calc(var(--hand-card-w, 122px) * -.72);
      background: linear-gradient(135deg, #7f1d1d 0%, #450a0a 60%, #1a0a0a 100%);
      border: 2px solid #c9a227;
      box-shadow: 0 4px 10px rgba(0,0,0,.5);
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      transform: rotate(180deg);
    }
    .card-back:first-child { margin-left: 0; }
    .card-back img {
      width: calc(var(--hand-card-w, 122px) * .78);
      height: calc(var(--hand-card-w, 122px) * .78);
      object-fit: contain;
      pointer-events: none;
    }

    .badge {
      position: absolute;
      top: 6px;
      right: 0;
      background: rgba(15, 23, 42, .95);
      border: 1px solid rgba(252, 165, 165, .55);
      color: #fde68a;
      font-size: .72rem;
      font-weight: 800;
      line-height: 1;
      padding: 2px 6px;
      border-radius: 999px;
      box-shadow: 0 0 6px rgba(252, 165, 165, .3);
      z-index: 1;
    }
  `],
  host: { class: 'block' },
})
export class HandCountComponent {
  readonly count = input<number>(0);
  readonly visibleCount = computed(() => Math.min(this.count(), 7));
  readonly cardIndices = computed(() => Array.from({ length: this.visibleCount() }, (_, i) => i));

  handTooltip(): string {
    return `Opponent hand · ${this.count()} card(s)`;
  }
}
