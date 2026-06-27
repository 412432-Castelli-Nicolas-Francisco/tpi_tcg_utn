import { inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';

@Injectable({ providedIn: 'root' })
export class LobbyTransitionService {
  private readonly router = inject(Router);

  readonly active = signal(false);
  private pending = false;

  /** Start the exit animation; the overlay calls `done()` when finished. */
  navigateToLobby(): void {
    if (this.pending) return;
    this.pending = true;
    this.active.set(true);
  }

  /** Called by the overlay component when its animation timeline completes. */
  done(): void {
    this.active.set(false);
    this.pending = false;
    this.router.navigate(['/launcher/play']);
  }
}
