import { ChangeDetectionStrategy, Component, effect, input, signal } from '@angular/core';
import { ChatWindowComponent } from '../../chat-window/chat-window.component';

@Component({
  selector: 'app-chat-toggle',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ChatWindowComponent],
  template: `
    <button class="toggle" type="button" (click)="toggle()" aria-label="Chat">
      <span class="icon">💬</span>
    </button>
    <div class="panel" [class.panel--open]="isOpen()">
      <button class="close" (click)="close()" aria-label="Close chat">×</button>
      <app-chat-window [gameId]="gameId()" [gameFinished]="gameFinished()" />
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
      transition: transform .15s, border-color .15s;
    }
    .toggle:hover { transform: scale(1.08); border-color: var(--cta-yellow); }

    .panel {
      position: fixed;
      top: 5%; bottom: 5%; left: -340px;
      width: 320px;
      background: rgba(15, 15, 26, .96);
      border-right: 2px solid var(--gold);
      border-radius: 0 12px 12px 0;
      transition: left .3s ease;
      z-index: var(--z-modals);
      display: flex; flex-direction: column;
      box-shadow: 4px 0 24px rgba(0,0,0,.6);
    }
    .panel--open { left: 0; }
    .close {
      position: absolute; top: 8px; right: 8px;
      width: 32px; height: 32px;
      border: 1px solid var(--border);
      background: transparent;
      color: var(--text-primary);
      cursor: pointer;
      font-size: 1.4rem; line-height: 1;
      border-radius: 4px;
    }
    .close:hover { border-color: var(--cta-yellow); color: var(--cta-yellow); }
  `],
  host: { class: 'block' },
})
export class ChatToggleComponent {
  readonly gameId = input.required<number>();
  readonly gameFinished = input<boolean>(false);
  /** Increment this counter to programmatically toggle the panel open. */
  readonly forceToggle = input<number>(0);

  private readonly _open = signal(false);
  readonly isOpen = this._open.asReadonly();

  constructor() {
    effect(() => {
      if (this.forceToggle() > 0) this._open.update((v) => !v);
    });
  }

  toggle(): void { this._open.update((v) => !v); }
  close(): void { this._open.set(false); }
}
