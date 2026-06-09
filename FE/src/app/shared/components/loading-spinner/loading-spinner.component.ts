import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-loading-spinner',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="loading-container">
      <div class="spinner-ring"></div>
      <span class="loading-text">{{ message() }}</span>
    </div>
  `,
  styles: [`
    .loading-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      flex: 1;
      gap: 24px;
      padding: 80px 0;
    }
    .spinner-ring {
      width: 48px;
      height: 48px;
      border: 2px solid rgba(201, 162, 39, 0.15);
      border-top-color: rgba(201, 162, 39, 0.8);
      border-radius: 50%;
      animation: spin 1s linear infinite;
    }
    .loading-text {
      font-family: var(--font-family-base);
      font-size: 11px;
      letter-spacing: 0.3em;
      text-transform: uppercase;
      color: rgba(240, 232, 208, 0.4);
      animation: pulse 2s ease-in-out infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    @keyframes pulse { 0%, 100% { opacity: 0.4; } 50% { opacity: 0.8; } }
  `]
})
export class LoadingSpinnerComponent {
  message = input('Cargando');
}
