import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  DestroyRef,
  AfterViewChecked,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Client, IMessage } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { environment } from '../../../../environments/environment';
import { ACCESS_TOKEN_KEY } from '../../auth/shared/auth.service';
import { ChatMessage, GameChatService } from '../services/game-chat.service';

@Component({
  selector: 'app-chat-window',
  standalone: true,
  imports: [FormsModule, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './chat-window.component.html',
  styleUrl: './chat-window.component.css',
  host: { class: 'block' },
})
export class ChatWindowComponent implements OnInit, OnDestroy, AfterViewChecked {
  @ViewChild('messagesContainer') private messagesContainer!: ElementRef<HTMLDivElement>;

  readonly gameId = input.required<number>();
  readonly gameFinished = input<boolean>(false);
  readonly botMessageReceived = output<void>();
  private readonly chatService = inject(GameChatService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly _messages = signal<ChatMessage[]>([]);
  readonly messages = computed(() => this._messages());
  readonly error = signal<string | null>(null);

  inputText = '';
  private client: Client | null = null;
  private shouldScroll = false;

  ngOnInit(): void {
    this.chatService.getHistory(this.gameId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (history) => {
        this.mergeMessages(history.messages);
        this.connectChat();
      },
      error: () => this.error.set(this.translate.instant('GAME.CHAT.LOAD_ERROR')),
    });
  }

  private connectChat(): void {
    const token = localStorage.getItem(ACCESS_TOKEN_KEY) ?? '';
    this.client = new Client({
      webSocketFactory: () => new SockJS(environment.wsUrl),
      connectHeaders: { Authorization: `Bearer ${token}` },
      onConnect: () => {
        this.client!.subscribe(
          `/topic/game/${this.gameId()}/chat`,
          (msg: IMessage) => {
            const data = JSON.parse(msg.body) as ChatMessage;
            this.mergeMessages([data]);
            if (data.messageType === 'BOT') {
              this.botMessageReceived.emit();
            }
          }
        );
      },
      reconnectDelay: 5000,
    });
    this.client.activate();
  }

  ngAfterViewChecked(): void {
    if (this.shouldScroll) {
      this.scrollToBottom();
      this.shouldScroll = false;
    }
  }

  ngOnDestroy(): void {
    this.client?.deactivate();
    this.client = null;
  }

  sendMessage(): void {
    const text = this.inputText.trim();
    if (!text || this.gameFinished()) return;
    this.error.set(null);
    this.chatService.send(this.gameId(), text).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (message) => {
        this.mergeMessages([message]);
        this.inputText = '';
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? this.translate.instant('GAME.CHAT.SEND_ERROR'));
      },
    });
  }

  private mergeMessages(incoming: ChatMessage[]): void {
    this._messages.update((current) => {
      const byId = new Map(current.map((message) => [message.id, message]));
      incoming.forEach((message) => byId.set(message.id, message));
      return [...byId.values()].sort(
        (left, right) =>
          new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime()
      );
    });
    this.shouldScroll = true;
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
