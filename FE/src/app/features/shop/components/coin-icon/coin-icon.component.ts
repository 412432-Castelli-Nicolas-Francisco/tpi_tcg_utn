import { ChangeDetectionStrategy, Component, input } from '@angular/core';

let coinIconUid = 0;

/**
 * Codemon "C" coin icon (cardinal-points design): navy face, gold ring,
 * four diamonds at the cardinal points and a gold "C" at the center.
 * Scales to 100% of its host so the consumer controls the size via CSS.
 */
@Component({
  selector: 'app-coin-icon',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'coin-icon-host' },
  styles: `
    .coin-icon-host {
      display: inline-flex;
      line-height: 0;
    }
    svg {
      width: 100%;
      height: 100%;
      display: block;
    }
  `,
  template: `
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <radialGradient [attr.id]="gradId" cx="35%" cy="30%" r="75%">
          <stop offset="0%" [attr.stop-color]="accentLight()" />
          <stop offset="100%" [attr.stop-color]="accentDark()" />
        </radialGradient>
      </defs>

      <!-- Coin face -->
      <circle cx="24" cy="24" r="22" fill="#161622" [attr.stroke]="'url(#' + gradId + ')'" stroke-width="2.5" />
      <circle cx="24" cy="24" r="22" fill="none" [attr.stroke]="stroke()" stroke-width="0.6" />

      <!-- Concentric guide rings -->
      <circle cx="24" cy="24" r="16" fill="none" [attr.stroke]="accentDark()" stroke-width="0.7" opacity="0.55" />
      <circle cx="24" cy="24" r="11" fill="none" [attr.stroke]="accentDark()" stroke-width="0.6" opacity="0.4" />

      <!-- Cardinal-point diamonds (N, E, S, W) -->
      <g [attr.fill]="accentLight()">
        <path d="M24 5.5 l2.4 2.4 -2.4 2.4 -2.4 -2.4 z" />
        <path d="M42.5 24 l-2.4 2.4 -2.4 -2.4 2.4 -2.4 z" />
        <path d="M24 42.5 l2.4 -2.4 -2.4 -2.4 -2.4 2.4 z" />
        <path d="M5.5 24 l2.4 2.4 2.4 -2.4 -2.4 -2.4 z" />
      </g>

      <!-- Center "C" -->
      <text
        x="24"
        y="32"
        text-anchor="middle"
        font-size="22"
        font-weight="700"
        font-family="Montserrat, sans-serif"
        [attr.fill]="accentLight()"
      >C</text>
    </svg>
  `,
})
export class CoinIconComponent {
  readonly accentLight = input<string>('#e8c547');
  readonly accentDark = input<string>('#8a6e1a');
  readonly stroke = input<string>('rgba(201,162,39,0.5)');

  protected readonly gradId = `coin-grad-${coinIconUid++}`;
}
