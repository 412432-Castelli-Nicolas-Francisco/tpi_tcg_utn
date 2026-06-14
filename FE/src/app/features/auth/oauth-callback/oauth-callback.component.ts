import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, of, tap } from 'rxjs';
import { TranslatePipe } from '@ngx-translate/core';
import {
  ACCESS_TOKEN_KEY,
  AuthService,
  LAUNCHER_ENTRY_KEY,
  REFRESH_TOKEN_KEY,
} from '../shared/auth.service';

@Component({
  selector: 'app-oauth-callback',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
  template: `
    <div class="min-h-screen flex flex-col items-center justify-center bg-gray-950 gap-4">
      <div class="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
      <p class="text-gray-400 text-sm">{{ 'OAUTH.SIGNING_IN' | translate }}</p>
    </div>
  `,
})
export class OAuthCallbackComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);

  ngOnInit(): void {
    const params = this.route.snapshot.queryParams;
    const token = params['token'];
    const refreshToken = params['refreshToken'];
    const error = params['error'];

    if (error) {
      this.router.navigate(['/auth/login'], { queryParams: { error } });
      return;
    }

    if (!token || !refreshToken) {
      this.router.navigate(['/auth/login']);
      return;
    }

    localStorage.setItem(ACCESS_TOKEN_KEY, token);
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);

    this.authService
      .getMe()
      .pipe(
        tap(user => this.authService.setCurrentUser(user)),
        catchError(() => of(null)),
      )
      .subscribe(() => {
        sessionStorage.setItem(LAUNCHER_ENTRY_KEY, 'true');
        void this.router.navigate(['/launcher/play']);
      });
  }
}
