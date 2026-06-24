import { ChangeDetectionStrategy, Component, effect, input, output, signal } from '@angular/core';
import { ChatWindowComponent } from '../../chat-window/chat-window.component';

@Component({
  selector: 'app-chat-toggle',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ChatWindowComponent],
  template: `
    <button
      class="toggle"
      type="button"
      (click)="toggle()"
      [attr.aria-label]="unreadCount() > 0 ? 'Chat, ' + unreadCount() + ' unread messages' : 'Chat'"
    >
      <span class="icon">💬</span>
      @if (unreadCount() > 0) {
        <span class="badge" aria-hidden="true">{{ unreadCount() }}</span>
      }
    </button>
    <div class="panel" [class.panel--open]="isOpen()">
      <header class="panel__header">
        <span class="panel__title">Chat</span>
        <button class="close" type="button" (click)="close()" aria-label="Close chat">×</button>
      </header>
      <app-chat-window
        [gameId]="gameId()"
        [gameFinished]="gameFinished()"
        (botMessageReceived)="onBotMessageReceived()"
      />
    </div>
  `,
  styles: [`
    .toggle {
      width: 48px; height: 48px;
      border-radius: 50%;
      border: 2px solid rgba(255,255,255,.25);
      background: rgba(0,0,0,.6);
      color: #fff;
      cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      font-size: 1.4rem;
      position: relative;
      transition: transform .15s, border-color .15s;
    }
    .toggle:hover { transform: scale(1.08); border-color: var(--cta-yellow); }
    .toggle:focus-visible { outline: 3px solid var(--cta-yellow); outline-offset: 2px; }
    .badge {
      position: absolute;
      top: -7px;
      right: -7px;
      min-width: 20px;
      height: 20px;
      padding: 0 5px;
      border-radius: 999px;
      background: #ef4444;
      color: #fff;
      border: 2px solid #111827;
      font: 500 0.7rem/16px var(--font-family-base);
      text-align: center;
    }

    .panel {
      position: fixed;
      bottom: 72px;
      left: -340px;
      width: 320px;
      height: clamp(240px, 30dvh, 360px);
      background: rgba(10, 15, 28, .72);
      backdrop-filter: blur(10px) saturate(115%);
      -webkit-backdrop-filter: blur(10px) saturate(115%);
      border-top: 1px solid rgba(255, 255, 255, .14);
      border-bottom: 1px solid rgba(255, 255, 255, .14);
      border-radius: 0 12px 12px 0;
      transition: left .3s ease;
      z-index: var(--z-modals);
      display: flex; flex-direction: column;
      box-shadow: 4px 0 24px rgba(0,0,0,.6);
    }
    .panel--open { left: 0; }
    .panel__header {
      min-height: 52px;
      padding: 0 12px 0 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid var(--border);
      background: rgba(5, 8, 18, .38);
    }
    .panel__title {
      color: var(--text-primary);
      font-size: 1rem;
      font-weight: 600;
      letter-spacing: .06em;
      text-transform: uppercase;
    }
    app-chat-window {
      flex: 1;
      min-height: 0;
    }
    .close {
      width: 32px; height: 32px;
      border: 1px solid var(--border);
      background: transparent;
      color: var(--text-primary);
      cursor: pointer;
      font-size: 1.4rem; line-height: 1;
      border-radius: 4px;
    }
    .close:hover { border-color: var(--cta-yellow); color: var(--cta-yellow); }
    @media (max-height: 700px) {
      .panel {
        bottom: 64px;
        height: min(240px, calc(100dvh - 80px));
      }
    }

    @media (max-width: 640px) {
      .toggle {
        width: 42px;
        height: 42px;
        font-size: 1.15rem;
        border-width: 1px;
      }

      .panel {
        left: .5rem;
        right: .5rem;
        bottom: calc(var(--hand-zone-h, 112px) + 3.5rem + max(.45rem, env(safe-area-inset-bottom)));
        width: auto;
        height: min(36dvh, 18rem);
        border: 1px solid rgba(255, 255, 255, .14);
        border-radius: 12px;
        opacity: 0;
        transform: translateY(12px);
        pointer-events: none;
        transition: opacity .18s ease, transform .18s ease;
      }

      .panel--open {
        left: .5rem;
        opacity: 1;
        transform: translateY(0);
        pointer-events: auto;
      }

      .panel__header {
        min-height: 44px;
      }
    }
  `],
  host: { class: 'block' },
})
export class ChatToggleComponent {
  readonly gameId = input.required<number>();
  readonly gameFinished = input<boolean>(false);
  readonly opened = output<void>();
  /** Increment this counter to programmatically toggle the panel open. */
  readonly forceToggle = input<number>(0);

  private readonly _open = signal(false);
  readonly isOpen = this._open.asReadonly();
  readonly unreadCount = signal(0);

  constructor() {
    effect(() => {
      if (this.forceToggle() > 0) {
        const next = !this._open();
        this._open.set(next);
        if (next) {
          this.unreadCount.set(0);
          this.opened.emit();
        }
      }
    });
  }

  toggle(): void {
    const next = !this._open();
    this._open.set(next);
    if (next) {
      this.unreadCount.set(0);
      this.opened.emit();
    }
  }

  onBotMessageReceived(): void {
    if (!this._open()) {
      this.unreadCount.update((count) => count + 1);
    }
  }

  close(): void { this._open.set(false); }
}
