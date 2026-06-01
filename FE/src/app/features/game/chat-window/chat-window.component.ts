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
import { environment } from '../../../../environments/environment';
import { ACCESS_TOKEN_KEY } from '../../auth/shared/auth.service';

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
  templateUrl: './chat-window.component.html',
  styleUrl: './chat-window.component.css',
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
