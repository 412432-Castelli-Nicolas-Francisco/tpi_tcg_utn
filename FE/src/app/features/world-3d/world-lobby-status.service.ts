import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface LobbyStatus {
  lobbyId: string;
  activePlayers: number;
  maxPlayers: number;
  full: boolean;
}

@Injectable({ providedIn: 'root' })
export class WorldLobbyStatusService {
  private readonly http = inject(HttpClient);

  async getStatus(lobbyId: string): Promise<LobbyStatus> {
    return firstValueFrom(
      this.http.get<LobbyStatus>(`${environment.apiUrl}/world/${lobbyId}/status`),
    );
  }
}
