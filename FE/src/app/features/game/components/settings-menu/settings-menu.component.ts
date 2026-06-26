import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { GameModalComponent } from '../game-modal/game-modal.component';
import { SettingsService } from '../../../../shared/services/settings.service';

@Component({
  selector: 'app-settings-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, GameModalComponent],
  template: `
    @if (open()) {
      <!-- Backdrop: click outside closes -->
      <div class="backdrop" (click)="close.emit()" aria-hidden="true"></div>

      <div class="popover" role="menu" aria-label="Settings">
        <div class="popover__header">
          <span class="popover__title">{{ 'GAME.SETTINGS.MATCH' | translate }}</span>
          <button class="popover__close" type="button" (click)="close.emit()" [attr.aria-label]="'COMMON.CLOSE' | translate">×</button>
        </div>

        <div class="popover__body">
          <button class="item item--chat" type="button" role="menuitem" (click)="onToggleChat()">
            <span class="item__icon">💬</span>
            <span class="item__label">{{ 'GAME.SETTINGS.CHAT' | translate }}</span>
          </button>

          <div class="music-control" role="group" aria-label="Language">
            <div class="music-control__row">
              <span class="item__icon">🌐</span>
              <span class="item__label">{{ 'SETTINGS.LANGUAGE' | translate }}</span>
              <div class="language-toggle">
                <button
                  type="button"
                  class="lang-btn"
                  [class.active]="settingsService.language() === 'es'"
                  (click)="onLanguageChange('es')">ES</button>
                <button
                  type="button"
                  class="lang-btn"
                  [class.active]="settingsService.language() === 'en'"
                  (click)="onLanguageChange('en')">EN</button>
              </div>
            </div>
          </div>

          <div class="music-control" role="group" aria-label="Music">
            <div class="music-control__row">
              <span class="item__icon">♪</span>
              <span class="item__label">{{ 'GAME.SETTINGS.MUSIC' | translate }}</span>
              <button
                class="music-toggle"
                type="button"
                [class.music-toggle--off]="!musicEnabled()"
                (click)="onMusicToggle()">
                {{ (musicEnabled() ? 'GAME.SETTINGS.ON' : 'GAME.SETTINGS.OFF') | translate }}
              </button>
            </div>
            <label class="music-slider">
              <span>{{ 'GAME.SETTINGS.VOLUME' | translate }}</span>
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
            <div class="music-track" aria-label="Music track">
              <button
                class="music-track__arrow"
                type="button"
                [disabled]="!musicEnabled() || !canChangeMusicTrack()"
                (click)="previousMusicTrack.emit()"
                aria-label="Previous song">
                ‹
              </button>
              <span class="music-track__name" [attr.title]="musicTrackName()">
                <span class="music-track__text">{{ musicTrackName() }}</span>
              </span>
              <button
                class="music-track__arrow"
                type="button"
                [disabled]="!musicEnabled() || !canChangeMusicTrack()"
                (click)="nextMusicTrack.emit()"
                aria-label="Next song">
                ›
              </button>
            </div>
          </div>

          <hr class="divider" />

          @if (!gameFinished()) {
            <button class="item item--concede" type="button" role="menuitem" (click)="onConcede()">
              <span class="item__icon">⚐</span>
              <span class="item__label">{{ 'GAME.SETTINGS.CONCEDE' | translate }}</span>
            </button>
          }

          <button class="item item--exit" type="button" role="menuitem" (click)="onExit()">
            <span class="item__icon">🚪</span>
            <span class="item__label">{{ 'GAME.SETTINGS.EXIT' | translate }}</span>
          </button>
        </div>
      </div>
    }

    @if (showConcedeConfirm()) {
      <app-game-modal
        titleId="concede-title"
        descriptionId="concede-description"
        size="compact"
        tone="danger"
      >
        <span game-modal-eyebrow class="game-modal-eyebrow">
          {{ 'GAME.MODAL.CONFIRM_ACTION' | translate }}
        </span>
        <h2 game-modal-title id="concede-title" class="game-modal-title">
          {{ 'GAME.SETTINGS.CONCEDE_TITLE' | translate }}
        </h2>
        <p game-modal-description id="concede-description" class="game-modal-description">
          {{ 'GAME.SETTINGS.CONCEDE_MSG' | translate }}
        </p>

        <div game-modal-actions class="game-modal-actions">
          <button type="button" class="game-modal-button" (click)="showConcedeConfirm.set(false)">
            {{ 'GAME.SETTINGS.CANCEL' | translate }}
          </button>
          <button
            type="button"
            class="game-modal-button game-modal-button--danger"
            (click)="onConcedeConfirmed()"
          >
            {{ 'GAME.SETTINGS.CONCEDE' | translate }}
          </button>
        </div>
      </app-game-modal>
    }

    @if (showExitConfirm()) {
      <app-game-modal
        titleId="exit-title"
        descriptionId="exit-description"
        size="compact"
        tone="danger"
      >
        <span game-modal-eyebrow class="game-modal-eyebrow">
          {{ 'GAME.MODAL.CONFIRM_ACTION' | translate }}
        </span>
        <h2 game-modal-title id="exit-title" class="game-modal-title">
          {{ 'GAME.SETTINGS.EXIT_TITLE' | translate }}
        </h2>
        <p game-modal-description id="exit-description" class="game-modal-description">
          {{ 'GAME.SETTINGS.EXIT_MSG' | translate }}
        </p>

        <div game-modal-actions class="game-modal-actions">
          <button type="button" class="game-modal-button" (click)="showExitConfirm.set(false)">
            {{ 'GAME.SETTINGS.CANCEL' | translate }}
          </button>
          <button
            type="button"
            class="game-modal-button game-modal-button--danger"
            (click)="onExitConfirmed()"
          >
            {{ 'GAME.SETTINGS.EXIT' | translate }}
          </button>
        </div>
      </app-game-modal>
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
      width: 230px;
      max-width: calc(100vw - 2rem);
      background: var(--bg-card, #0f0f1a);
      border: 1px solid var(--border, rgba(201,162,39,.2));
      border-radius: 16px;
      font-family: var(--font-family-base);
      box-shadow:
        0 0 0 1px rgba(201,162,39,.05),
        0 24px 60px rgba(0,0,0,.65),
        inset 0 1px 0 rgba(201,162,39,.1);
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
      border-bottom: 1px solid rgba(201,162,39,.08);
    }
    .popover__title {
      font-family: var(--font-family-base);
      font-size: .72rem;
      font-weight: 600;
      letter-spacing: .14em;
      color: var(--gold-dim);
      text-transform: uppercase;
    }
    .popover__close {
      width: 22px; height: 22px;
      display: grid; place-items: center;
      background: rgba(255,255,255,.03);
      border: 1px solid var(--border);
      color: var(--text-secondary);
      font-size: 1.1rem;
      cursor: pointer;
      border-radius: 4px;
      line-height: 1;
    }
    .popover__close:hover { background: rgba(255,255,255,.05); color: var(--text-primary); border-color: var(--border-hover); }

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
      border-radius: 7px;
      background: rgba(255,255,255,.03);
      border: 1px solid var(--border);
      color: var(--text-secondary);
      font-size: .9rem;
      font-weight: 400;
      cursor: pointer;
      text-align: left;
      transition: background .1s, border-color .1s, color .1s;
    }
    .item:hover { background: rgba(255,255,255,.05); border-color: var(--border-hover); color: var(--text-primary); }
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
      border: 1px solid rgba(251, 191, 36, .48);
      border-radius: 6px;
      background: rgba(15, 23, 42, .9);
      color: #fef3c7;
      font-size: .68rem;
      font-weight: 700;
      cursor: pointer;
    }
    .music-toggle--off {
      border-color: rgba(148, 163, 184, .35);
      background: rgba(15, 23, 42, .95);
      color: #cbd5e1;
    }
    .music-toggle:hover {
      background: rgba(251, 191, 36, .14);
      border-color: rgba(251, 191, 36, .86);
    }
    .music-slider {
      display: grid;
      grid-template-columns: auto 1fr auto;
      align-items: center;
      gap: .55rem;
      color: #94a3b8;
      font-size: .7rem;
      font-weight: 600;
    }
    .music-slider input {
      min-width: 86px;
      accent-color: #fbbf24;
    }
    .music-track {
      display: grid;
      grid-template-columns: 26px minmax(0, 126px) 26px;
      justify-content: center;
      align-items: center;
      gap: .45rem;
      margin-top: .55rem;
    }
    .music-track__arrow {
      width: 26px;
      height: 26px;
      display: grid;
      place-items: center;
      border: 1px solid rgba(251, 191, 36, .35);
      border-radius: 6px;
      background: rgba(15, 23, 42, .86);
      color: #facc15;
      font-size: 1.15rem;
      font-weight: 700;
      line-height: 1;
      cursor: pointer;
    }
    .music-track__arrow:disabled {
      cursor: default;
      opacity: .36;
      color: #64748b;
      border-color: rgba(148, 163, 184, .16);
    }
    .music-track__arrow:not(:disabled):hover {
      background: rgba(251, 191, 36, .14);
      border-color: rgba(251, 191, 36, .65);
    }
    .music-track__name {
      min-width: 0;
      width: 100%;
      padding: .34rem .5rem;
      border-radius: 6px;
      background: rgba(0, 0, 0, .24);
      color: #e5e7eb;
      font-size: .72rem;
      font-weight: 600;
      text-align: center;
      white-space: nowrap;
      overflow: hidden;
    }
    .music-track__text {
      display: inline-block;
      min-width: 100%;
      padding-inline: .25rem;
      animation: track-name-marquee 7s ease-in-out infinite;
    }
    .music-track__name:hover .music-track__text,
    .music-track__name:focus-within .music-track__text {
      animation-duration: 4.8s;
    }
    @keyframes track-name-marquee {
      0%, 18% { transform: translateX(0); }
      45%, 58% { transform: translateX(calc(-1 * max(0px, calc(100% - 110px)))); }
      82%, 100% { transform: translateX(0); }
    }
    @media (prefers-reduced-motion: reduce) {
      .music-track__text {
        animation: none;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    }

    .divider {
      border: none;
      border-top: 1px solid rgba(255, 255, 255, .07);
      margin: .2rem 0;
    }

    .language-toggle {
      display: flex;
      gap: 4px;
      margin-left: auto;
    }
    .lang-btn {
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid transparent;
      color: #94a3b8;
      border-radius: 4px;
      padding: 2px 6px;
      font-size: 0.75rem;
      font-weight: 600;
      cursor: pointer;
    }
    .lang-btn:hover {
      background: rgba(255, 255, 255, 0.1);
    }
    .lang-btn.active {
      background: rgba(251, 191, 36, 0.15);
      color: #facc15;
      border-color: rgba(251, 191, 36, 0.4);
    }
  `],
  host: { class: 'block' },
})
export class SettingsMenuComponent {
  readonly settingsService = inject(SettingsService);
  readonly translateService = inject(TranslateService);

  readonly open = input<boolean>(false);
  readonly gameFinished = input<boolean>(false);
  readonly musicEnabled = input<boolean>(true);
  readonly musicVolume = input<number>(32);
  readonly musicTrackName = input<string>('Battle Theme');
  readonly canChangeMusicTrack = input<boolean>(false);

  readonly close = output<void>();
  readonly concedeRequested = output<void>();
  readonly toggleChatRequested = output<void>();
  readonly exitRequested = output<void>();
  readonly musicEnabledChange = output<boolean>();
  readonly musicVolumeChange = output<number>();
  readonly previousMusicTrack = output<void>();
  readonly nextMusicTrack = output<void>();

  readonly showConcedeConfirm = signal(false);
  readonly showExitConfirm = signal(false);

  onLanguageChange(lang: 'es' | 'en'): void {
    this.settingsService.setLanguage(lang);
    this.translateService.use(lang);
  }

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
    this.showExitConfirm.set(true);
  }

  onExitConfirmed(): void {
    this.showExitConfirm.set(false);
    this.close.emit();
    this.exitRequested.emit();
  }
}
