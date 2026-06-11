import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { EMPTY, Subscription, catchError, interval, startWith, switchMap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../features/auth/shared/auth.service';

/** Cada cuánto se manda el latido de presencia (ms). El TTL de la clave en Redis es 90s. */
const HEARTBEAT_INTERVAL_MS = 30_000;

/** Inactividad a partir de la cual el usuario pasa de "active" a "away" (ms). */
const IDLE_THRESHOLD_MS = 60_000;

type PresenceState = 'active' | 'away' | 'in_game';

/**
 * Reporta la presencia del usuario al backend mientras la app está abierta.
 *
 * Manda `POST /api/users/me/heartbeat` cada 30s con el estado calculado a partir de la
 * última actividad (mouse/teclado/scroll/touch) y la visibilidad de la pestaña:
 *  - `active`: pestaña visible y actividad hace < 1 min.
 *  - `away`: pestaña en segundo plano, o sin actividad por ≥ 1 min.
 *
 * El latido solo se envía si hay sesión iniciada; al cerrar sesión deja de enviarse y la
 * clave de presencia expira sola en Redis (≤ 90s).
 */
@Injectable({ providedIn: 'root' })
export class HeartbeatService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  private readonly endpoint = `${environment.apiUrl}/users/me/heartbeat`;
  private lastActivity = Date.now();
  private subscription: Subscription | null = null;

  start(): void {
    if (this.subscription || typeof window === 'undefined') return;

    const markActivity = () => (this.lastActivity = Date.now());
    const events = ['mousemove', 'keydown', 'scroll', 'touchstart', 'click'];
    events.forEach((e) => window.addEventListener(e, markActivity, { passive: true }));
    document.addEventListener('visibilitychange', markActivity);

    this.subscription = interval(HEARTBEAT_INTERVAL_MS)
      .pipe(
        startWith(0),
        switchMap(() => {
          if (!this.authService.isAuthenticated()) return EMPTY;
          return this.http
            .post<void>(this.endpoint, { state: this.currentState() })
            .pipe(catchError(() => EMPTY));
        })
      )
      .subscribe();
  }

  stop(): void {
    this.subscription?.unsubscribe();
    this.subscription = null;
  }

  private currentState(): PresenceState {
    // Dentro de una partida (/game/:id) reporta "in_game" → no cuenta como online ni ausente.
    if (this.router.url.startsWith('/game')) {
      return 'in_game';
    }
    const hidden = typeof document !== 'undefined' && document.visibilityState !== 'visible';
    if (hidden || Date.now() - this.lastActivity >= IDLE_THRESHOLD_MS) {
      return 'away';
    }
    return 'active';
  }
}
