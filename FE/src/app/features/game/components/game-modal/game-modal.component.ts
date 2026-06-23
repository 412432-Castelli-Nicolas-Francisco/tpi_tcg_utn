import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  input,
  output,
} from '@angular/core';
import { A11yModule } from '@angular/cdk/a11y';

export type GameModalSize = 'compact' | 'medium' | 'wide';
export type GameModalTone = 'default' | 'success' | 'danger';

@Component({
  selector: 'app-game-modal',
  imports: [A11yModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'onEscape()',
  },
  template: `
    <div class="game-modal-backdrop" (mousedown)="onBackdropMouseDown($event)">
      <section
        class="game-modal-panel"
        [class.game-modal-panel--compact]="size() === 'compact'"
        [class.game-modal-panel--medium]="size() === 'medium'"
        [class.game-modal-panel--wide]="size() === 'wide'"
        [class.game-modal-panel--success]="tone() === 'success'"
        [class.game-modal-panel--danger]="tone() === 'danger'"
        role="dialog"
        aria-modal="true"
        [attr.aria-labelledby]="titleId()"
        [attr.aria-describedby]="descriptionId() || null"
        cdkTrapFocus
        [cdkTrapFocusAutoCapture]="true"
        (mousedown)="$event.stopPropagation()"
      >
        <header class="game-modal-panel__header">
          <div class="game-modal-panel__heading">
            <div class="game-modal-panel__emblem" aria-hidden="true">
              <svg viewBox="0 0 64 64" fill="none">
                <circle cx="32" cy="32" r="29" stroke="currentColor" stroke-width="2" />
                <path d="M3 32h21M40 32h21" stroke="currentColor" stroke-width="2" />
                <circle cx="32" cy="32" r="8" stroke="currentColor" stroke-width="2" />
                <circle cx="32" cy="32" r="3.5" fill="currentColor" />
              </svg>
            </div>
            <ng-content select="[game-modal-eyebrow]" />
            <ng-content select="[game-modal-title]" />
            <ng-content select="[game-modal-description]" />
          </div>

          @if (dismissible()) {
            <button
              type="button"
              class="game-modal-panel__close"
              [attr.aria-label]="closeLabel()"
              (click)="closed.emit()"
            >
              <span aria-hidden="true">×</span>
            </button>
          }
        </header>

        <div class="game-modal-panel__body">
          <ng-content />
        </div>

        <ng-content select="[game-modal-actions]" />
      </section>
    </div>
  `,
  styles: `
    :host {
      display: contents;
    }

    @property --game-modal-holo-angle {
      syntax: '<angle>';
      inherits: false;
      initial-value: 0deg;
    }

    .game-modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: var(--z-game-modal, 1000);
      display: grid;
      place-items: center;
      min-height: 100dvh;
      padding:
        max(1rem, env(safe-area-inset-top))
        max(1rem, env(safe-area-inset-right))
        max(1rem, env(safe-area-inset-bottom))
        max(1rem, env(safe-area-inset-left));
      background:
        linear-gradient(rgba(201, 162, 39, .025) 1px, transparent 1px),
        linear-gradient(90deg, rgba(201, 162, 39, .025) 1px, transparent 1px),
        radial-gradient(ellipse 58% 48% at 50% 45%, rgba(201, 162, 39, .07), transparent 68%),
        rgba(4, 4, 10, .86);
      background-size: 60px 60px, 60px 60px, auto, auto;
      backdrop-filter: blur(10px) saturate(.72);
      -webkit-backdrop-filter: blur(10px) saturate(.72);
      animation: game-modal-backdrop-in var(--game-modal-duration, 180ms) ease-out both;
    }

    .game-modal-backdrop::after {
      content: '';
      position: absolute;
      inset: 0;
      background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.035'/%3E%3C/svg%3E");
      opacity: .35;
      pointer-events: none;
    }

    .game-modal-panel {
      position: relative;
      isolation: isolate;
      display: flex;
      flex-direction: column;
      width: min(100%, 32rem);
      max-height: min(88dvh, 50rem);
      overflow: hidden;
      border: 1px solid var(--border, rgba(201, 162, 39, .2));
      border-radius: var(--game-modal-radius, 24px);
      background: var(--bg-card, #0f0f1a);
      color: var(--text-primary);
      font-family: var(--font-family-base);
      box-shadow:
        0 0 0 1px rgba(201, 162, 39, .05),
        0 40px 80px rgba(0, 0, 0, .65),
        0 0 40px var(--game-modal-glow, rgba(201, 162, 39, .04)),
        inset 0 1px 0 rgba(201, 162, 39, .1);
      animation: game-modal-panel-in var(--game-modal-duration, 180ms) cubic-bezier(.2, .8, .2, 1) both;
    }

    .game-modal-panel::before {
      content: '';
      position: absolute;
      z-index: 2;
      inset: -1px;
      padding: 1px;
      border-radius: inherit;
      background: conic-gradient(
        from var(--game-modal-holo-angle),
        rgba(124, 58, 237, 0) 0%,
        rgba(124, 58, 237, .38) 10%,
        rgba(14, 165, 233, .38) 20%,
        rgba(16, 185, 129, .28) 30%,
        rgba(201, 162, 39, .5) 40%,
        rgba(244, 63, 94, .28) 50%,
        rgba(124, 58, 237, .38) 60%,
        rgba(14, 165, 233, 0) 70%,
        rgba(201, 162, 39, 0) 100%
      );
      mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
      mask-composite: exclude;
      -webkit-mask-composite: xor;
      opacity: .5;
      pointer-events: none;
      animation: game-modal-holo-spin 8s linear infinite;
    }

    .game-modal-panel--compact {
      width: min(100%, 25rem);
    }

    .game-modal-panel--medium {
      width: min(100%, 32rem);
    }

    .game-modal-panel--wide {
      width: min(100%, 48rem);
    }

    .game-modal-panel--success {
      --game-modal-glow: rgba(16, 185, 129, .09);
      --game-modal-accent: #87a878;
    }

    .game-modal-panel--danger {
      --game-modal-glow: rgba(244, 63, 94, .08);
      --game-modal-accent: #f43f5e;
    }

    .game-modal-panel__header {
      display: flex;
      align-items: flex-start;
      gap: 1rem;
      padding: clamp(1.5rem, 4vw, 2rem) clamp(1.25rem, 4vw, 2rem) 1rem;
    }

    .game-modal-panel__heading {
      min-width: 0;
      flex: 1;
      text-align: center;
    }

    .game-modal-panel__emblem {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 2.75rem;
      height: 2.75rem;
      margin: 0 auto .65rem;
      color: var(--game-modal-accent, var(--gold, #c9a227));
      filter: drop-shadow(0 0 12px rgba(201, 162, 39, .32));
    }

    .game-modal-panel__emblem svg {
      width: 100%;
      height: 100%;
    }

    .game-modal-panel__close {
      flex: 0 0 auto;
      display: grid;
      place-items: center;
      width: 2.75rem;
      height: 2.75rem;
      margin: -.45rem -.45rem 0 0;
      border: 1px solid var(--border, rgba(201, 162, 39, .2));
      border-radius: 10px;
      background: rgba(255, 255, 255, .03);
      color: var(--text-secondary);
      font: inherit;
      font-size: 1.35rem;
      cursor: pointer;
      transition: background 150ms ease, border-color 150ms ease, color 150ms ease, transform 150ms ease;
    }

    .game-modal-panel__close:hover {
      border-color: var(--border-hover, rgba(201, 162, 39, .5));
      background: rgba(255, 255, 255, .05);
      color: var(--text-primary);
      transform: translateY(-1px);
    }

    .game-modal-panel__close:focus-visible {
      outline: 3px solid rgba(251, 191, 36, .42);
      outline-offset: 2px;
    }

    .game-modal-panel__body {
      min-height: 0;
      overflow: auto;
      padding: 0 clamp(1.25rem, 4vw, 2rem) clamp(1.25rem, 4vw, 1.75rem);
      overscroll-behavior: contain;
      scrollbar-color: rgba(201, 162, 39, .45) transparent;
    }

    @keyframes game-modal-backdrop-in {
      from { opacity: 0; }
      to { opacity: 1; }
    }

    @keyframes game-modal-panel-in {
      from { opacity: 0; transform: translateY(.75rem) scale(.975); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }

    @keyframes game-modal-holo-spin {
      from { --game-modal-holo-angle: 0deg; }
      to { --game-modal-holo-angle: 360deg; }
    }

    @media (max-width: 640px) {
      .game-modal-backdrop {
        align-items: end;
        padding-inline: .65rem;
        padding-bottom: max(.65rem, env(safe-area-inset-bottom));
      }

      .game-modal-panel {
        width: 100%;
        max-height: min(88dvh, 52rem);
        border-radius: 22px 22px 16px 16px;
      }

      .game-modal-panel__header {
        gap: .65rem;
        padding: .95rem .95rem .55rem;
      }

      .game-modal-panel__emblem {
        width: 2.05rem;
        height: 2.05rem;
        margin-bottom: .4rem;
      }

      .game-modal-panel__close {
        width: 2.45rem;
        height: 2.45rem;
        margin: -.25rem -.25rem 0 0;
      }

      .game-modal-panel__body {
        padding: 0 .85rem 1rem;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .game-modal-backdrop,
      .game-modal-panel {
        animation-duration: 1ms;
      }

      .game-modal-panel::before {
        animation: none;
      }

      .game-modal-panel__close {
        transition: none;
      }
    }
  `,
})
export class GameModalComponent {
  readonly titleId = input.required<string>();
  readonly descriptionId = input<string>();
  readonly size = input<GameModalSize>('medium');
  readonly tone = input<GameModalTone>('default');
  readonly dismissible = input(false, { transform: booleanAttribute });
  readonly closeLabel = input('Close');
  readonly closed = output<void>();

  onBackdropMouseDown(event: MouseEvent): void {
    if (this.dismissible() && event.target === event.currentTarget) {
      this.closed.emit();
    }
  }

  onEscape(): void {
    if (this.dismissible()) {
      this.closed.emit();
    }
  }
}
