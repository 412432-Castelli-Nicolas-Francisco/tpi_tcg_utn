import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-loading-spinner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
  template: `
    <div class="loading-container">
      <img class="codemon-spinner" src="assets/codemon-loader.svg" alt="Loading">
      <span class="loading-text">{{ message() || ('COMMON.LOADING' | translate) }}<span class="dots">...</span></span>
    </div>
  `,
  styles: [`
    .loading-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 60vh;
      gap: 40px;
      padding: 80px 0;
      position: relative;
    }
    .loading-container::before {
      content: '';
      position: absolute;
      width: 300px;
      height: 300px;
      top: 50%;
      left: 50%;
      translate: -50% -50%;
      background: radial-gradient(circle, rgba(201, 162, 39, 0.07) 0%, transparent 70%);
      pointer-events: none;
    }
    .codemon-spinner {
      width: 160px;
      height: 160px;
      animation: spin-scale 1.2s ease-in-out infinite;
      filter: drop-shadow(0 0 18px rgba(201, 162, 39, 0.3));
      position: relative;
    }
    .loading-text {
      font-family: var(--font-family-base);
      font-size: 14px;
      letter-spacing: 0.35em;
      text-transform: uppercase;
      color: var(--gold);
      opacity: 0.8;
      animation: pulse 2s ease-in-out infinite;
    }
    .dots {
      display: inline-block;
      width: 0;
      overflow: hidden;
      vertical-align: bottom;
      animation: dots 2s steps(4, end) infinite;
    }
    @keyframes spin-scale {
      0%   { transform: rotate(0deg) scale(1); }
      50%  { transform: rotate(180deg) scale(1.06); }
      100% { transform: rotate(360deg) scale(1); }
    }
    @keyframes pulse { 0%, 100% { opacity: 0.4; } 50% { opacity: 0.8; } }
    @keyframes dots { to { width: 1.8em; } }
  `]
})
export class LoadingSpinnerComponent {
  message = input('');
}
