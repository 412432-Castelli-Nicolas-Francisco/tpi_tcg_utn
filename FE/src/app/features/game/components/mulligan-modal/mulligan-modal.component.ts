import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  input,
  output,
} from '@angular/core';

@Component({
  selector: 'app-mulligan-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mulligan-backdrop">
      <div class="mulligan-box">
        <h2 class="mulligan-title">Mulligan</h2>
        @if (isOwnMulligan()) {
          <p class="mulligan-body">
            Your hand had no Basic Pokémon and was reshuffled
            @if (mulliganCount() > 1) {
              <span class="mulligan-count">(×{{ mulliganCount() }})</span>
            }.
          </p>
          @if (extraCardsDrawn() > 0) {
            <p class="mulligan-extra">
              Your opponent draws {{ extraCardsDrawn() }} extra card(s).
            </p>
          }
        } @else {
          <p class="mulligan-body">
            Opponent reshuffled their hand
            @if (mulliganCount() > 1) {
              <span class="mulligan-count">(×{{ mulliganCount() }})</span>
            }.
          </p>
          @if (extraCardsDrawn() > 0) {
            <p class="mulligan-extra">
              You draw {{ extraCardsDrawn() }} extra card(s).
            </p>
          }
        }
        <button class="mulligan-ok" (click)="dismissed.emit()">OK</button>
      </div>
    </div>
  `,
  styles: [`
    .mulligan-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.65);
      z-index: 200;
      display: flex;
      align-items: center;
      justify-content: center;
      animation: fadein 0.15s ease;
    }
    @keyframes fadein {
      from { opacity: 0; }
      to   { opacity: 1; }
    }
    .mulligan-box {
      background: #1a1a2e;
      border: 1px solid #c9a227;
      border-radius: 0.75rem;
      padding: 2rem;
      max-width: 360px;
      width: 90%;
      text-align: center;
      color: #e8e8e8;
    }
    .mulligan-title {
      font-family: 'Cinzel', serif;
      font-size: 1.5rem;
      color: #c9a227;
      margin: 0 0 1rem;
    }
    .mulligan-body {
      margin: 0 0 0.5rem;
      line-height: 1.6;
      font-size: 0.95rem;
    }
    .mulligan-count {
      color: #f59e0b;
      font-weight: 700;
      margin-left: 0.25rem;
    }
    .mulligan-extra {
      color: #f59e0b;
      margin: 0.5rem 0 0;
      font-size: 0.875rem;
    }
    .mulligan-ok {
      margin-top: 1.5rem;
      padding: 0.5rem 2.5rem;
      background: #c9a227;
      color: #0a0a0f;
      border: none;
      border-radius: 0.375rem;
      font-weight: 700;
      font-size: 0.9rem;
      cursor: pointer;
      transition: background 0.15s;
    }
    .mulligan-ok:hover { background: #e8c547; }
  `],
  host: { class: 'block' },
})
export class MulliganModalComponent implements OnInit, OnDestroy {
  readonly isOwnMulligan = input.required<boolean>();
  readonly mulliganCount = input.required<number>();
  readonly extraCardsDrawn = input<number>(0);
  readonly dismissed = output<void>();

  private timer?: ReturnType<typeof setTimeout>;

  ngOnInit(): void {
    this.timer = setTimeout(() => this.dismissed.emit(), 5000);
  }

  ngOnDestroy(): void {
    clearTimeout(this.timer);
  }
}
