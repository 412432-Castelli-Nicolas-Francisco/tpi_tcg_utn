import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-hand-count',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stack-wrap" [attr.aria-label]="'Opponent hand: ' + count() + ' cards'">
      <div class="card-stack">
        @for (i of cardIndices(); track i) {
          <div class="card-back" [style.margin-left]="i === 0 ? '0' : '-14px'"></div>
        }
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
    }

    .card-stack {
      display: flex;
      align-items: flex-start;
    }

    .card-back {
      width: 36px;
      aspect-ratio: 2.5/3.5;
      border-radius: 4px;
      flex-shrink: 0;
      background:
        radial-gradient(ellipse 60% 40% at 50% 35%, #2563eb 0%, #1e3a8a 60%, #0e1f5a 100%);
      border: 1.5px solid #d97706;
      box-shadow: 0 2px 6px rgba(0,0,0,.5), inset 0 0 0 2px rgba(255,255,255,.08);
    }

    .badge {
      position: absolute;
      bottom: 2px;
      right: -10px;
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
}
