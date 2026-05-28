import {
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
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Client, IMessage } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { environment } from '../../../../../environments/environment';
import { ACCESS_TOKEN_KEY } from '../../../auth/services/auth.service';

interface ChatMessage {
  playerId: number;
  username: string;
  text: string;
  isBot: boolean;
  timestamp: string;
}

@Component({
  selector: 'app-chat-window',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="chat-window">
      <div class="chat-messages" #messagesContainer>
        @for (msg of messages(); track msg.timestamp) {
          <div class="chat-msg" [class.chat-msg--bot]="msg.isBot">
            <span class="chat-author">
              {{ msg.username }}{{ msg.isBot ? ' [Bot]' : '' }}:
            </span>
            <span class="chat-text">{{ msg.text }}</span>
          </div>
        }
      </div>
      <div class="chat-input-row">
        <input
          class="chat-input"
          type="text"
          [(ngModel)]="inputText"
          [disabled]="gameFinished()"
          maxlength="100"
          placeholder="Type a message..."
          (keydown.enter)="sendMessage()"
        />
        <button
          class="chat-send"
          [disabled]="gameFinished() || !inputText.trim()"
          (click)="sendMessage()"
        >Send</button>
      </div>
    </div>
  `,
  styles: [`
    .chat-window {
      display: flex;
      flex-direction: column;
      height: 220px;
      background: #111827;
      border: 1px solid #374151;
      border-radius: 0.5rem;
      overflow: hidden;
    }
    .chat-messages {
      flex: 1;
      overflow-y: auto;
      padding: 0.5rem;
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }
    .chat-msg { font-size: 0.8rem; color: #d1d5db; }
    .chat-msg--bot .chat-author { color: #a78bfa; }
    .chat-author { font-weight: 700; margin-right: 4px; }
    .chat-input-row { display: flex; border-top: 1px solid #374151; }
    .chat-input {
      flex: 1;
      background: #1f2937;
      border: none;
      color: #f9fafb;
      padding: 0.5rem;
      font-size: 0.8rem;
      outline: none;
    }
    .chat-send {
      padding: 0.5rem 0.75rem;
      background: #3b82f6;
      color: white;
      border: none;
      cursor: pointer;
      font-size: 0.8rem;
    }
    .chat-send:disabled { background: #374151; cursor: not-allowed; }
  `],
  host: { class: 'block' },
})
export class ChatWindowComponent implements OnInit, OnDestroy, AfterViewChecked {
  @ViewChild('messagesContainer') private messagesContainer!: ElementRef<HTMLDivElement>;

  readonly gameId = input.required<number>();
  readonly gameFinished = input<boolean>(false);

  private readonly _messages = signal<ChatMessage[]>([]);
  readonly messages = computed(() => this._messages());

  inputText = '';
  private client: Client | null = null;
  private shouldScroll = false;

  ngOnInit(): void {
    const token = localStorage.getItem(ACCESS_TOKEN_KEY) ?? '';
    this.client = new Client({
      webSocketFactory: () => new SockJS(environment.wsUrl),
      connectHeaders: { Authorization: `Bearer ${token}` },
      onConnect: () => {
        this.client!.subscribe(
          `/topic/game/${this.gameId()}/chat`,
          (msg: IMessage) => {
            const data = JSON.parse(msg.body) as ChatMessage;
            this._messages.update((m) => [...m, data]);
            this.shouldScroll = true;
          }
        );
      },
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
    if (!text || !this.client?.active) return;
    this.client.publish({
      destination: `/app/game/${this.gameId()}/chat`,
      body: JSON.stringify({ text }),
    });
    this.inputText = '';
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
