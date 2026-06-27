import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { AudioService } from '../../../shared/services/audio.service';

@Component({
  selector: 'app-avatar-picker-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
  template: `
    <div class="ap-backdrop" (click)="cancelled.emit()">
      <div class="ap-box" (click)="$event.stopPropagation()">
        <h2 class="ap-title">{{ 'PROFILE.INFO.AVATAR_MODAL.TITLE' | translate }}</h2>
        <p class="ap-subtitle">{{ 'PROFILE.INFO.AVATAR_MODAL.SUBTITLE' | translate }}</p>

        <div class="ap-grid">
          @for (avatar of avatars; track avatar) {
            <button
              type="button"
              class="ap-option"
              [class.ap-option--selected]="avatar === selectedAvatar()"
              (click)="audioService.playSfx('/audio/button-click.m4a'); selectedAvatar.set(avatar)"
              [disabled]="saving()"
              [attr.aria-label]="avatar"
            >
              <img [src]="avatar" alt="" class="ap-option-img" />
            </button>
          }
        </div>

        <div class="ap-actions">
          <button type="button" class="ap-cancel" (click)="audioService.playSfx('/audio/cancel_btn_sfx.mp3'); cancelled.emit()" [disabled]="saving()">
            {{ 'COMMON.CANCEL' | translate }}
          </button>
          <button
            type="button"
            class="ap-save"
            (click)="save()"
            [disabled]="saving() || !canSave()"
          >
            @if (saving()) {
              {{ 'PROFILE.INFO.AVATAR_MODAL.SAVING' | translate }}
            } @else {
              {{ 'PROFILE.INFO.SAVE' | translate }}
            }
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host { display: contents; }

    .ap-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.65);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 200;
      padding: 16px;
    }

    .ap-box {
      background: var(--bg-card);
      border: 1px solid var(--border-hover);
      border-radius: 16px;
      padding: 24px;
      max-width: 440px;
      width: 100%;
      overflow: hidden;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.6);
    }

    .ap-title {
      font-family: var(--font-family-base);
      font-size: 17px;
      font-weight: 600;
      color: var(--text-primary);
      margin-bottom: 4px;
    }

    .ap-subtitle {
      font-size: 13px;
      color: var(--text-secondary);
      margin-bottom: 18px;
    }

    .ap-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 12px;
      width: 100%;
      min-width: 0;
    }

    .ap-option {
      position: relative;
      display: grid;
      place-items: center;
      width: 100%;
      min-width: 0;
      aspect-ratio: 1;
      border-radius: 12px;
      border: 2px solid var(--border);
      background: rgba(255, 255, 255, 0.04);
      cursor: pointer;
      padding: 6px;
      overflow: hidden;
      transition: border-color 0.15s, transform 0.15s, background 0.15s;
    }

    .ap-option:hover:not(:disabled) {
      border-color: var(--border-hover);
      transform: translateY(-2px);
      background: rgba(255, 255, 255, 0.08);
    }

    .ap-option:disabled { cursor: default; opacity: 0.6; }

    .ap-option--selected {
      border-color: #c9a227;
      box-shadow: 0 0 12px rgba(201, 162, 39, 0.4);
    }

    .ap-option-img {
      display: block;
      width: auto;
      height: auto;
      max-width: 82%;
      max-height: 82%;
      object-fit: contain;
      border-radius: 8px;
    }

    .ap-actions {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      margin-top: 20px;
    }

    .ap-cancel {
      padding: 8px 18px;
      border-radius: 8px;
      border: 1px solid var(--border-hover);
      background: transparent;
      color: var(--text-secondary);
      font-size: 13px;
      cursor: pointer;
      transition: background 0.15s, color 0.15s;
    }

    .ap-cancel:hover:not(:disabled) {
      background: rgba(255, 255, 255, 0.06);
      color: var(--text-primary);
    }

    .ap-save {
      padding: 8px 20px;
      border-radius: 8px;
      border: 1px solid rgba(201, 162, 39, 0.55);
      background: linear-gradient(135deg, rgba(201, 162, 39, 0.28), rgba(124, 58, 237, 0.22));
      color: var(--gold-light);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: border-color 0.15s, box-shadow 0.15s, opacity 0.15s;
    }

    .ap-save:hover:not(:disabled) {
      border-color: var(--gold-light);
      box-shadow: 0 0 12px rgba(201, 162, 39, 0.3);
    }

    .ap-save:disabled {
      opacity: 0.45;
      cursor: default;
    }

    @media (max-width: 480px) {
      .ap-grid { grid-template-columns: repeat(3, 1fr); }
    }
  `],
})
export class AvatarPickerModalComponent implements OnInit {
  readonly audioService = inject(AudioService);
  /** Currently applied avatar, used as the initial highlighted choice. */
  readonly current = input<string | null>(null);
  /** Disables the grid/buttons while a selection is being saved. */
  readonly saving = input<boolean>(false);

  readonly selected = output<string>();
  readonly cancelled = output<void>();

  readonly avatars: string[] = [
    '/avatars/icon0001_f00_s0.png',
    '/avatars/icon0004_f00_s0.png',
    '/avatars/icon0007_f00_s0.png',
    '/avatars/icon0025_f00_s0.png',
    '/avatars/icon0039_f00_s0.png',
    '/avatars/icon0054_f00_s0.png',
    '/avatars/icon0094_f00_s0.png',
    '/avatars/icon0492_f00_s0.png',
  ];

  /** The avatar the user has tentatively picked, not yet saved. */
  readonly selectedAvatar = signal<string | null>(null);

  /** Enabled only once a different avatar than the current one is picked. */
  readonly canSave = computed(() => {
    const choice = this.selectedAvatar();
    return choice != null && choice !== this.current();
  });

  ngOnInit(): void {
    this.selectedAvatar.set(this.current());
  }

  save(): void {
    this.audioService.playSfx('/audio/button-click.m4a');
    const choice = this.selectedAvatar();
    if (choice && choice !== this.current()) {
      this.selected.emit(choice);
    }
  }
}
