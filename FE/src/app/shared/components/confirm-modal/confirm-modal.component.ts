import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { AudioService } from '../../services/audio.service';

@Component({
  selector: 'app-confirm-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="modal-backdrop" (click)="audioService.playSfx('/audio/cancel_btn_sfx.mp3'); cancelled.emit()">
      <div class="modal-box" (click)="$event.stopPropagation()">
        <h2 class="modal-title">{{ title() }}</h2>
        <p class="modal-message">{{ message() }}</p>
        <div class="modal-actions">
          @if (showCancelButton()) {
            <button type="button" class="modal-btn" (click)="audioService.playSfx('/audio/cancel_btn_sfx.mp3'); cancelled.emit()">{{ cancelLabel() }}</button>
          }
          <button type="button" class="modal-btn danger" (click)="audioService.playSfx('/audio/button-click.m4a'); confirmed.emit()">{{ confirmLabel() }}</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: contents;
    }

    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.65);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 200;
    }

    .modal-box {
      background: var(--bg-card);
      border: 1px solid var(--border-hover);
      border-radius: 16px;
      padding: 28px 24px;
      max-width: 360px;
      width: calc(100% - 32px);
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.6);
    }

    .modal-title {
      font-family: var(--font-family-base);
      font-size: 16px;
      font-weight: 500;
      color: var(--text-primary);
      margin-bottom: 12px;
    }

    .modal-message {
      font-size: 13px;
      color: var(--text-secondary);
      margin-bottom: 20px;
      line-height: 1.5;
    }

    .modal-actions {
      display: flex;
      gap: 10px;
      justify-content: flex-end;
    }

    .modal-btn {
      padding: 8px 16px;
      border-radius: 8px;
      border: 1px solid var(--border-hover);
      background: transparent;
      color: var(--text-secondary);
      font-size: 13px;
      cursor: pointer;
      transition: background 0.15s, color 0.15s, border-color 0.15s;
    }

    .modal-btn:hover {
      background: rgba(255, 255, 255, 0.06);
      color: var(--text-primary);
    }

    .modal-btn.danger {
      background: rgba(185, 28, 28, 0.15);
      border-color: rgba(185, 28, 28, 0.4);
      color: #f87171;
    }

    .modal-btn.danger:hover {
      background: rgba(185, 28, 28, 0.3);
      border-color: #f87171;
      color: #fca5a5;
    }
  `],
})
export class ConfirmModalComponent {
  private readonly translate = inject(TranslateService);
  readonly audioService = inject(AudioService);

  readonly title = input.required<string>();
  readonly message = input.required<string>();
  readonly confirmLabel = input(this.translate.instant('COMMON.CONFIRM'));
  readonly cancelLabel = input(this.translate.instant('COMMON.CANCEL'));

  readonly showCancelButton = input(true);

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
}
