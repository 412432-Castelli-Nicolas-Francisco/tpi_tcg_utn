import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  signal,
} from '@angular/core';
import { ConfirmModalComponent } from '../../../../shared/components/confirm-modal/confirm-modal.component';

@Component({
  selector: 'app-settings-menu',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ConfirmModalComponent],
  template: `
    @if (open()) {
      <!-- Backdrop: click outside closes -->
      <div class="backdrop" (click)="close.emit()" aria-hidden="true"></div>

      <div class="popover" role="menu" aria-label="Settings">
        <div class="popover__header">
          <span class="popover__title">Partida</span>
          <button class="popover__close" type="button" (click)="close.emit()" aria-label="Cerrar">×</button>
        </div>

        <div class="popover__body">
          <button class="item item--chat" type="button" role="menuitem" (click)="onToggleChat()">
            <span class="item__icon">💬</span>
            <span class="item__label">Chat</span>
          </button>

          <div class="music-control" role="group" aria-label="Música">
            <div class="music-control__row">
              <span class="item__icon">♪</span>
              <span class="item__label">Música</span>
              <button
                class="music-toggle"
                type="button"
                [class.music-toggle--off]="!musicEnabled()"
                (click)="onMusicToggle()">
                {{ musicEnabled() ? 'On' : 'Off' }}
              </button>
            </div>
            <label class="music-slider">
              <span>Volumen</span>
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                [value]="musicVolume()"
                [disabled]="!musicEnabled()"
                (input)="onVolumeInput($event)" />
              <span>{{ musicVolume() }}%</span>
            </label>
          </div>

          <hr class="divider" />

          @if (!gameFinished()) {
            <button class="item item--concede" type="button" role="menuitem" (click)="onConcede()">
              <span class="item__icon">⚐</span>
              <span class="item__label">Rendirse</span>
            </button>
          }

          <button class="item item--exit" type="button" role="menuitem" (click)="onExit()">
            <span class="item__icon">🚪</span>
            <span class="item__label">Salir al lobby</span>
          </button>
        </div>
      </div>
    }

    @if (showConcedeConfirm()) {
      <app-confirm-modal
        title="¿Rendirse?"
        message="Tu rival gana automáticamente. Esta acción no se puede deshacer."
        confirmLabel="Rendirme"
        cancelLabel="Cancelar"
        (confirmed)="onConcedeConfirmed()"
        (cancelled)="showConcedeConfirm.set(false)"
      />
    }
  `,
  styles: [`
    :host { display: contents; }

    .backdrop {
      position: fixed; inset: 0;
      z-index: 19;
    }

    .popover {
      position: fixed;
      top: 3.5rem;
      right: 1rem;
      z-index: 20;
      min-width: 200px;
      background: rgba(10, 14, 26, .97);
      border: 1px solid rgba(255, 255, 255, .12);
      border-radius: 12px;
      box-shadow:
        0 0 0 1px rgba(255, 255, 255, .04) inset,
        0 12px 40px rgba(0, 0, 0, .7),
        0 0 20px rgba(0, 0, 0, .4);
      overflow: hidden;
      animation: pop-in .12s ease-out;
    }

    @keyframes pop-in {
      from { opacity: 0; transform: translateY(-6px) scale(.97); }
      to   { opacity: 1; transform: translateY(0)   scale(1); }
    }

    .popover__header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: .6rem .9rem .5rem;
      border-bottom: 1px solid rgba(255, 255, 255, .08);
    }
    .popover__title {
      font-size: .8rem;
      font-weight: 800;
      letter-spacing: .1em;
      color: #94a3b8;
      text-transform: uppercase;
    }
    .popover__close {
      width: 22px; height: 22px;
      display: grid; place-items: center;
      background: none;
      border: none;
      color: #6b7280;
      font-size: 1.1rem;
      cursor: pointer;
      border-radius: 4px;
      line-height: 1;
    }
    .popover__close:hover { background: rgba(255,255,255,.08); color: #e5e7eb; }

    .popover__body {
      padding: .4rem .5rem;
      display: flex;
      flex-direction: column;
      gap: .15rem;
    }

    .item {
      display: flex;
      align-items: center;
      gap: .7rem;
      width: 100%;
      padding: .6rem .75rem;
      border-radius: 8px;
      background: none;
      border: none;
      color: #e2e8f0;
      font-size: .9rem;
      font-weight: 600;
      cursor: pointer;
      text-align: left;
      transition: background .1s;
    }
    .item:hover { background: rgba(255, 255, 255, .07); }
    .item__icon { font-size: 1rem; width: 1.2rem; text-align: center; }

    .item--concede { color: #fca5a5; }
    .item--concede:hover { background: rgba(239, 68, 68, .12); }

    .item--exit { color: #94a3b8; }
    .item--exit:hover { background: rgba(255, 255, 255, .05); }

    .music-control {
      padding: .6rem .75rem .7rem;
      border-radius: 8px;
      background: rgba(255, 255, 255, .035);
      color: #e2e8f0;
    }
    .music-control__row {
      display: flex;
      align-items: center;
      gap: .7rem;
      margin-bottom: .55rem;
    }
    .music-toggle {
      margin-left: auto;
      min-width: 44px;
      height: 24px;
      border: 1px solid rgba(251, 191, 36, .55);
      border-radius: 999px;
      background: rgba(251, 191, 36, .92);
      color: #241000;
      font-size: .68rem;
      font-weight: 900;
      cursor: pointer;
    }
    .music-toggle--off {
      border-color: rgba(148, 163, 184, .35);
      background: rgba(15, 23, 42, .95);
      color: #cbd5e1;
    }
    .music-slider {
      display: grid;
      grid-template-columns: auto 1fr auto;
      align-items: center;
      gap: .55rem;
      color: #94a3b8;
      font-size: .7rem;
      font-weight: 800;
    }
    .music-slider input {
      min-width: 86px;
      accent-color: #fbbf24;
    }

    .divider {
      border: none;
      border-top: 1px solid rgba(255, 255, 255, .07);
      margin: .2rem 0;
    }
  `],
  host: { class: 'block' },
})
export class SettingsMenuComponent {
  readonly open = input<boolean>(false);
  readonly gameFinished = input<boolean>(false);
  readonly musicEnabled = input<boolean>(true);
  readonly musicVolume = input<number>(32);

  readonly close = output<void>();
  readonly concedeRequested = output<void>();
  readonly toggleChatRequested = output<void>();
  readonly exitRequested = output<void>();
  readonly musicEnabledChange = output<boolean>();
  readonly musicVolumeChange = output<number>();

  readonly showConcedeConfirm = signal(false);

  onConcede(): void {
    this.showConcedeConfirm.set(true);
  }

  onConcedeConfirmed(): void {
    this.showConcedeConfirm.set(false);
    this.close.emit();
    this.concedeRequested.emit();
  }

  onToggleChat(): void {
    this.close.emit();
    this.toggleChatRequested.emit();
  }

  onMusicToggle(): void {
    this.musicEnabledChange.emit(!this.musicEnabled());
  }

  onVolumeInput(event: Event): void {
    const input = event.target as HTMLInputElement | null;
    this.musicVolumeChange.emit(Number(input?.value ?? 0));
  }

  onExit(): void {
    this.close.emit();
    this.exitRequested.emit();
  }
}
