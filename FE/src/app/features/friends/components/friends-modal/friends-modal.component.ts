import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, Renderer2, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { NgIconComponent } from '@ng-icons/core';

import { FriendService } from '../../../../shared/services/friend.service';

type AddFriendStatus = 'idle' | 'loading' | 'success' | 'error';

@Component({
  selector: 'app-friends-modal',
  host: { 'tabindex': '-1' },
  imports: [NgIconComponent, TranslatePipe, ReactiveFormsModule],
  templateUrl: './friends-modal.component.html',
  styleUrl: './friends-modal.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FriendsModalComponent implements OnInit {
  private readonly friendService = inject(FriendService);
  private readonly renderer = inject(Renderer2);
  private readonly destroyRef = inject(DestroyRef);

  
  readonly addFriendControl = new FormControl('', Validators.required);
  readonly addFriendStatus = signal<AddFriendStatus>('idle');
  readonly addFriendError = signal('');

  readonly isOpen = computed(() => this.friendService.isFriendsModalOpen());
  readonly requests = computed(() => this.friendService.requests());

  readonly hasAnyRequests = computed(() => this.requests().length > 0);

  ngOnInit(): void {
    this.friendService.loadFriends();
    this.friendService.loadPendingRequests();

    const unlisten = this.renderer.listen('document', 'keydown', (e: KeyboardEvent) => {
      if (e.key === 'Escape' && this.isOpen()) {
        this.close();
      }
    });
    this.destroyRef.onDestroy(() => unlisten());
  }

  close(): void {
    this.friendService.closeFriendsModal();
    this.addFriendControl.reset();
    this.addFriendStatus.set('idle');
    this.addFriendError.set('');
  }

  acceptRequest(friendshipId: number): void {
    this.friendService.acceptRequest(friendshipId);
  }

  declineRequest(friendshipId: number): void {
    this.friendService.declineRequest(friendshipId);
  }

  sendRequest(): void {
    const username = this.addFriendControl.value?.trim();
    if (!username || this.addFriendStatus() === 'loading') return;

    this.addFriendStatus.set('loading');
    this.addFriendError.set('');

    this.friendService.sendRequest(username).subscribe({
      next: () => {
        this.addFriendStatus.set('success');
        this.addFriendControl.reset();
        setTimeout(() => this.addFriendStatus.set('idle'), 2000);
      },
      error: (err) => {
        this.addFriendStatus.set('error');
        this.addFriendError.set(err?.error?.message ?? 'Something went wrong');
      },
    });
  }

  onBackdropClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('modal-backdrop')) {
      this.close();
    }
  }

}
