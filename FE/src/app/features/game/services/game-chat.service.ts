import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface ChatMessage {
  id: number;
  gameId: number;
  userId: number | null;
  username: string;
  message: string;
  messageType: 'USER' | 'BOT' | 'SYSTEM';
  createdAt: string;
}

export interface ChatHistory {
  messages: ChatMessage[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

@Injectable({ providedIn: 'root' })
export class GameChatService {
  private readonly http = inject(HttpClient);

  getHistory(gameId: number): Observable<ChatHistory> {
    return this.http.get<ChatHistory>(
      `${environment.apiUrl}/games/${gameId}/chat?page=0&size=50`
    );
  }

  send(gameId: number, message: string): Observable<ChatMessage> {
    return this.http.post<ChatMessage>(
      `${environment.apiUrl}/games/${gameId}/chat`,
      { message }
    );
  }
}
