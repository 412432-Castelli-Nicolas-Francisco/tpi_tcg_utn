import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  inject,
  input,
  output,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { AudioService } from '../../../../shared/services/audio.service';

@Component({
  selector: 'app-mulligan-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
  template: `
    <div class="mulligan-backdrop">
      <div class="mulligan-box">
        <h2 class="mulligan-title">{{ 'GAME.BOARD.MULLIGAN' | translate }}</h2>
        @if (isOwnMulligan()) {
          <p class="mulligan-body">
            {{ 'GAME.BOARD.MULLIGAN_OWN' | translate }}
            @if (mulliganCount() > 1) {
              <span class="mulligan-count">(×{{ mulliganCount() }})</span>
            }.
          </p>
          @if (extraCardsDrawn() > 0) {
            <p class="mulligan-extra">
              {{ 'GAME.BOARD.MULLIGAN_OPPONENT_DRAWS' | translate: { count: extraCardsDrawn() } }}
            </p>
          }
        } @else {
          <p class="mulligan-body">
            {{ 'GAME.BOARD.MULLIGAN_OPPONENT' | translate }}
            @if (mulliganCount() > 1) {
              <span class="mulligan-count">(×{{ mulliganCount() }})</span>
            }.
          </p>
          @if (extraCardsDrawn() > 0) {
            <p class="mulligan-extra">
              {{ 'GAME.BOARD.MULLIGAN_YOU_DRAW' | translate: { count: extraCardsDrawn() } }}
            </p>
          }
        }
        <button class="mulligan-ok" (click)="onDismiss()">{{ 'COMMON.CONFIRM' | translate }}</button>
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
      min-height: 34px;
      padding: 0.5rem 2rem;
      background: rgba(15, 23, 42, .9);
      color: #fef3c7;
      border: 1px solid rgba(251, 191, 36, .62);
      border-radius: 7px;
      font-weight: 900;
      font-size: 0.82rem;
      cursor: pointer;
      transition: background 0.15s, border-color 0.15s;
    }
    .mulligan-ok:hover { background: rgba(251, 191, 36, .14); border-color: rgba(251, 191, 36, .9); }
  `],
  host: { class: 'block' },
})
export class MulliganModalComponent implements OnInit, OnDestroy {
  private readonly audioService = inject(AudioService);

  readonly isOwnMulligan = input.required<boolean>();
  readonly mulliganCount = input.required<number>();
  readonly extraCardsDrawn = input<number>(0);
  readonly dismissed = output<void>();

  private timer?: ReturnType<typeof setTimeout>;

  onDismiss(): void {
    this.audioService.playSfx('/audio/button-click.m4a');
    this.dismissed.emit();
  }

  ngOnInit(): void {
    this.timer = setTimeout(() => this.dismissed.emit(), 5000);
  }

  ngOnDestroy(): void {
    clearTimeout(this.timer);
  }
}
