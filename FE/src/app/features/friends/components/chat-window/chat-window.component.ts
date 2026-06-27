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
import { FriendService, OnlineStatus } from '../../../../shared/services/friend.service';

@Component({
  selector: 'app-chat-window',
  standalone: true,
  imports: [FormsModule, NgIconComponent, TranslatePipe],
  templateUrl: './chat-window.component.html',
  styleUrl: './chat-window.component.css',
  changeDetection: ChangeDetectionStrategy.Default,
  host: {
    '[class.minimized]': 'isMinimized()',
    '[class.has-new]': 'hasNewWhileMinimized()',
    '[class.drawer-open]': 'isDrawerOpen()',
  },
})
export class ChatWindowComponent implements OnInit, AfterViewChecked {
  @ViewChild('messagesContainer') private messagesContainer!: ElementRef<HTMLDivElement>;

  readonly friendshipId = input.required<number>();
  readonly friendUsername = input.required<string>();
  readonly friendStatus = input.required<OnlineStatus>();
  readonly friendInitials = input.required<string>();
  readonly friendAvatarUrl = input<string | null>(null);
  readonly closed = output<void>();

  private readonly chatService = inject(ChatService);
  private readonly authService = inject(AuthService);
  private readonly friendService = inject(FriendService);

  readonly messages = computed(() => this.chatService.conversations()[this.friendshipId()] ?? []);
  readonly currentUserId = this.authService.getCurrentUser()?.id ?? null;
  readonly isMinimized = computed(() => this.chatService.isChatMinimized());
  readonly hasNewWhileMinimized = computed(() => this.chatService.hasNewWhileMinimized());
  readonly newWhileMinimizedCount = computed(() => this.chatService.newWhileMinimizedCount());
  readonly isDrawerOpen = computed(() => this.friendService.isDrawerOpen());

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

  minimize(): void {
    this.chatService.toggleMinimize();
  }

  close(): void {
    this.chatService.closeChat();
    this.closed.emit();
  }

  /** El backend corre con TZ America/Argentina/Buenos_Aires (ver docker-compose) y
   *  serializa LocalDateTime sin offset, así que el wall-clock recibido ya es hora AR. */
  private static readonly AR_TZ = 'America/Argentina/Buenos_Aires';
  private static readonly AR_OFFSET = '-03:00'; // Argentina es UTC-3 fijo (sin horario de verano)

  private parseDate(createdAt: string | number[] | null | undefined): Date {
    if (!createdAt) return new Date(NaN);
    // LocalDateTime como string ISO sin zona: "2026-06-25T20:05:45.123456" → es hora AR
    if (typeof createdAt === 'string') {
      return new Date(createdAt.substring(0, 23) + ChatWindowComponent.AR_OFFSET);
    }
    // LocalDateTime como array timestamp: [year, month(1-12), day, hour, min, sec, nano] → hora AR
    if (Array.isArray(createdAt)) {
      const [y, mo = 1, d = 1, h = 0, mi = 0, s = 0] = createdAt;
      const p = (n: number) => String(n).padStart(2, '0');
      return new Date(`${y}-${p(mo)}-${p(d)}T${p(h)}:${p(mi)}:${p(s)}${ChatWindowComponent.AR_OFFSET}`);
    }
    return new Date(NaN);
  }

  formatTime(createdAt: string): string {
    const d = this.parseDate(createdAt);
    return isNaN(d.getTime())
      ? ''
      : d.toLocaleTimeString('es-AR', {
          timeZone: ChatWindowComponent.AR_TZ,
          hour: '2-digit',
          minute: '2-digit',
        });
  }

  formatDateLabel(createdAt: string): string {
    const d = this.parseDate(createdAt);
    if (isNaN(d.getTime())) return '';
    // Compara el día en zona AR (YYYY-MM-DD vía en-CA) para que "Hoy"/"Ayer" sean correctos.
    const arDay = (date: Date) =>
      date.toLocaleDateString('en-CA', { timeZone: ChatWindowComponent.AR_TZ });
    const now = new Date();
    const yesterday = new Date(now.getTime() - 86_400_000);
    if (arDay(d) === arDay(now)) return 'Hoy';
    if (arDay(d) === arDay(yesterday)) return 'Ayer';
    return d.toLocaleDateString('es-AR', {
      timeZone: ChatWindowComponent.AR_TZ,
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }

  showDateDivider(index: number): boolean {
    const msgs = this.messages();
    if (index === 0) return true;
    const prev = this.parseDate(msgs[index - 1].createdAt).toDateString();
    const curr = this.parseDate(msgs[index].createdAt).toDateString();
    return prev !== curr;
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
