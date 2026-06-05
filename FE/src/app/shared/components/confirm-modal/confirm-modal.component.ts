import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-confirm-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="modal-backdrop" (click)="cancelled.emit()">
      <div class="modal-box" (click)="$event.stopPropagation()">
        <h2 class="modal-title">{{ title() }}</h2>
        <p class="modal-message">{{ message() }}</p>
        <div class="modal-actions">
          @if (showCancelButton()) {
            <button type="button" class="modal-btn" (click)="cancelled.emit()">{{ cancelLabel() }}</button>
          }
          <button type="button" class="modal-btn danger" (click)="confirmed.emit()">{{ confirmLabel() }}</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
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
      border-radius: 8px;
      padding: 28px 24px;
      max-width: 360px;
      width: calc(100% - 32px);
    }

    .modal-title {
      font-family: inherit;
      font-size: 16px;
      font-weight: 700;
      color: var(--terra-100);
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
      border-radius: 6px;
      border: 1px solid var(--border-hover);
      background: transparent;
      color: var(--text-secondary);
      font-family: inherit;
      font-size: 13px;
      cursor: pointer;
      transition: background 0.15s, color 0.15s, border-color 0.15s;
    }

    .modal-btn:hover {
      background: var(--bg-hover);
      color: var(--text-primary);
    }

    .modal-btn.danger {
      background: var(--terra-500);
      border-color: var(--terra-900);
      color: var(--bg-editor);
    }

    .modal-btn.danger:hover {
      background: var(--terra-300);
      border-color: var(--terra-700);
      color: var(--bg-editor);
    }
  `],
})
export class ConfirmModalComponent {
  readonly title = input.required<string>();
  readonly message = input.required<string>();
  readonly confirmLabel = input('Confirm');
  readonly cancelLabel = input('Cancel');

  readonly showCancelButton = input(true);

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
}
