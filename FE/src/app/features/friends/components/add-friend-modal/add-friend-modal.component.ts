import {
  ChangeDetectionStrategy,
  Component,
  inject,
  output,
  signal,
} from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';

import { FriendService } from '../../../../shared/services/friend.service';

type ModalStatus = 'idle' | 'loading' | 'success' | 'error';

@Component({
  selector: 'app-add-friend-modal',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './add-friend-modal.component.html',
  styleUrl: './add-friend-modal.component.css',
})
export class AddFriendModalComponent {
  private readonly friendService = inject(FriendService);

  readonly closed = output<void>();

  readonly usernameControl = new FormControl('', Validators.required);
  readonly status = signal<ModalStatus>('idle');
  readonly errorMessage = signal('');

  submit(): void {
    const username = this.usernameControl.value?.trim();
    if (!username || this.status() === 'loading') return;

    this.status.set('loading');
    this.errorMessage.set('');

    this.friendService.sendRequest(username).subscribe({
      next: () => {
        this.status.set('success');
        this.usernameControl.reset();
      },
      error: (err) => {
        this.status.set('error');
        this.errorMessage.set(err?.error?.message ?? 'Something went wrong. Please try again.');
      },
    });
  }

  close(): void {
    this.closed.emit();
  }
}
