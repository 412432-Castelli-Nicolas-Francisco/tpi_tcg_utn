import {
  AfterViewChecked,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostBinding,
  HostListener,
  OnInit,
  ViewChild,
  computed,
  inject,
  input,
  output,
  signal,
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
  private readonly elementRef = inject(ElementRef<HTMLElement>);

  readonly messages = computed(() => this.chatService.conversations()[this.friendshipId()] ?? []);
  readonly currentUserId = this.authService.getCurrentUser()?.id ?? null;

  inputText = '';
  private lastMessageCount = 0;

  private readonly position = signal<{ left: number; top: number } | null>(null);
  private dragging = false;
  private dragOffsetX = 0;
  private dragOffsetY = 0;

  @HostBinding('class.dragging')
  get isDragging(): boolean {
    return this.dragging;
  }

  @HostBinding('style.left.px')
  get hostLeft(): number | null {
    return this.position()?.left ?? null;
  }

  @HostBinding('style.top.px')
  get hostTop(): number | null {
    return this.position()?.top ?? null;
  }

  @HostBinding('style.right')
  get hostRight(): string | null {
    return this.position() ? 'auto' : null;
  }

  @HostBinding('style.bottom')
  get hostBottom(): string | null {
    return this.position() ? 'auto' : null;
  }

  startDrag(event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('.chat-close')) return;

    const rect = this.elementRef.nativeElement.getBoundingClientRect();
    this.position.set({ left: rect.left, top: rect.top });
    this.dragOffsetX = event.clientX - rect.left;
    this.dragOffsetY = event.clientY - rect.top;
    this.dragging = true;
    event.preventDefault();
  }

  @HostListener('document:mousemove', ['$event'])
  onDrag(event: MouseEvent): void {
    if (!this.dragging) return;

    const el = this.elementRef.nativeElement;
    const maxLeft = window.innerWidth - el.offsetWidth;
    const maxTop = window.innerHeight - el.offsetHeight;
    const left = Math.min(Math.max(event.clientX - this.dragOffsetX, 0), Math.max(maxLeft, 0));
    const top = Math.min(Math.max(event.clientY - this.dragOffsetY, 0), Math.max(maxTop, 0));
    this.position.set({ left, top });
  }

  @HostListener('document:mouseup')
  endDrag(): void {
    this.dragging = false;
  }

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
