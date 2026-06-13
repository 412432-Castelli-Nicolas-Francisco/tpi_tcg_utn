import {
  AfterViewChecked,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  ViewChild,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgIconComponent } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';

import { AuthService } from '../../../auth/shared/auth.service';
import { ChatService } from '../../../../shared/services/chat.service';
import { OnlineStatus } from '../../../../shared/services/friend.service';

@Component({
  selector: 'app-chat-window',
  standalone: true,
  imports: [FormsModule, NgIconComponent, TranslatePipe],
  templateUrl: './chat-window.component.html',
  styleUrl: './chat-window.component.css',
})
export class ChatWindowComponent implements OnInit, AfterViewChecked {
  @ViewChild('messagesContainer') private messagesContainer!: ElementRef<HTMLDivElement>;

  readonly friendshipId = input.required<number>();
  readonly friendUsername = input.required<string>();
  readonly friendStatus = input.required<OnlineStatus>();
  readonly friendInitials = input.required<string>();
  readonly closed = output<void>();

  private readonly chatService = inject(ChatService);
  private readonly authService = inject(AuthService);

  readonly messages = computed(() => this.chatService.conversations()[this.friendshipId()] ?? []);
  readonly currentUserId = this.authService.getCurrentUser()?.id ?? null;

  inputText = '';
  private lastMessageCount = 0;

  ngOnInit(): void {
    this.chatService.openChat(this.friendshipId());
  }

  ngAfterViewChecked(): void {
    const count = this.messages().length;
    if (count !== this.lastMessageCount) {
      this.lastMessageCount = count;
      this.scrollToBottom();
    }
  }

  sendMessage(): void {
    const text = this.inputText.trim();
    if (!text) return;
    this.chatService.sendMessage(this.friendshipId(), text);
    this.inputText = '';
  }

  close(): void {
    this.chatService.closeChat();
    this.closed.emit();
  }

  private scrollToBottom(): void {
    try {
      const el = this.messagesContainer.nativeElement;
      el.scrollTop = el.scrollHeight;
    } catch {
      // noop
    }
  }
}
