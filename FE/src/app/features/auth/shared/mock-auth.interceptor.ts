import {
  HttpErrorResponse,
  HttpHandlerFn,
  HttpInterceptorFn,
  HttpRequest,
  HttpResponse,
} from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { delay } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';

function mockPayload(extraMs = 0): string {
  return btoa(
    JSON.stringify({ sub: '1', exp: Math.floor(Date.now() / 1000) + 3600 + extraMs })
  );
}

const MOCK_USER = {
  id: 1,
  username: 'Hernan',
  email: 'hernan@codemon.com',
  emailVerified: true,
  twoFactorEnabled: false,
  virtualCurrencyBalance: 500,
  skillRating: 1450,
  wins: 30,
  losses: 12,
  draws: 0,
  experienceTotal: 4200,
  accountLevel: 7,
  league: 'SILVER',
};

function buildMockToken(suffix = ''): string {
  return `eyJhbGciOiJIUzI1NiJ9.${mockPayload()}.mock_sig${suffix}`;
}

export const mockAuthInterceptor: HttpInterceptorFn = (
  req: HttpRequest<unknown>,
  next: HttpHandlerFn
) => {
  if (!environment.useMocks) {
    return next(req);
  }

  const path = new URL(req.url, 'http://x').pathname;
  const key = `${req.method} ${path}`;

  // Dynamic route: GET /api/users/{username} (public profile)
  const publicProfileMatch = req.method === 'GET' && /^\/api\/users\/(?!me($|\/))([^/]+)$/.test(path);
  if (publicProfileMatch) {
    const username = path.split('/').pop()!;
    return of(new HttpResponse({
      status: 200,
      body: {
        username,
        avatarUrl: null,
        createdAt: '2024-03-10T09:00:00',
        wins: 18,
        losses: 7,
        winRate: 0.72,
        skillRating: 1380,
        league: 'SILVER',
      },
    })).pipe(delay(environment.mockDelayMs));
  }

  switch (key) {
    case 'POST /api/auth/login': {
      const loginBody = req.body as { usernameOrEmail?: string } | null;
      // Simulate 2FA flow when username is 'mock2fa'
      if (loginBody?.usernameOrEmail === 'mock2fa') {
        return of(
          new HttpResponse({
            status: 200,
            body: {
              requires2FA: true,
              verificationToken: 'mock-verification-token-2fa',
            },
          })
        ).pipe(delay(environment.mockDelayMs));
      }
      return of(
        new HttpResponse({
          status: 200,
          body: {
            requires2FA: false,
            accessToken: buildMockToken(),
            refreshToken: '550e8400-e29b-41d4-a716-446655440000',
            expiresIn: 900000,
          },
        })
      ).pipe(delay(environment.mockDelayMs));
    }

    case 'POST /api/auth/register': {
      const body = req.body as { email?: string } | null;
      if (body?.email === 'duplicate@test.com') {
        return throwError(
          () =>
            new HttpErrorResponse({
              status: 409,
              error: { error: 'EMAIL_TAKEN', message: 'Email is already registered.' },
            })
        ).pipe(delay(environment.mockDelayMs));
      }
      // Backend returns tokens on register (auto-login).
      return of(
        new HttpResponse({
          status: 201,
          body: {
            message: 'User registered successfully',
            accessToken: buildMockToken(),
            refreshToken: '550e8400-e29b-41d4-a716-446655440002',
            expiresIn: 900000,
          },
        })
      ).pipe(delay(environment.mockDelayMs));
    }

    case 'POST /api/auth/logout': {
      return of(new HttpResponse({ status: 200, body: null })).pipe(
        delay(environment.mockDelayMs)
      );
    }

    case 'POST /api/auth/verify-email': {
      const body = req.body as { code?: string } | null;
      if (body?.code === '123456') {
        return of(
          new HttpResponse({
            status: 200,
            body: { message: 'Email verified successfully.' },
          })
        ).pipe(delay(environment.mockDelayMs));
      }
      return throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { error: 'INVALID_CODE', message: 'Invalid or expired verification code.' },
          })
      ).pipe(delay(environment.mockDelayMs));
    }

    case 'POST /api/auth/resend-verification': {
      return of(
        new HttpResponse({
          status: 200,
          body: { message: 'Verification code resent. Check your email.' },
        })
      ).pipe(delay(environment.mockDelayMs));
    }

    case 'POST /api/auth/2fa/verify': {
      const body2fa = req.body as { verificationToken?: string; code?: string } | null;
      if (body2fa?.verificationToken === 'mock-verification-token-2fa' && body2fa?.code === '123456') {
        return of(
          new HttpResponse({
            status: 200,
            body: {
              accessToken: buildMockToken(),
              refreshToken: '550e8400-e29b-41d4-a716-446655440003',
              expiresIn: 900000,
            },
          })
        ).pipe(delay(environment.mockDelayMs));
      }
      return throwError(
        () =>
          new HttpErrorResponse({
            status: 401,
            error: { error: 'INVALID_2FA_CODE', message: 'Invalid 2FA code.' },
          })
      ).pipe(delay(environment.mockDelayMs));
    }

    case 'POST /api/auth/refresh': {
      return of(
        new HttpResponse({
          status: 200,
          body: {
            accessToken: buildMockToken('_new'),
            refreshToken: '550e8400-e29b-41d4-a716-446655440001',
            expiresIn: 900000,
          },
        })
      ).pipe(delay(environment.mockDelayMs));
    }

    case 'GET /api/users/me': {
      return of(
        new HttpResponse({ status: 200, body: MOCK_USER })
      ).pipe(delay(environment.mockDelayMs));
    }

    case 'GET /api/users/me/profile': {
      return of(
        new HttpResponse({
          status: 200,
          body: {
            id: MOCK_USER.id,
            username: MOCK_USER.username,
            email: MOCK_USER.email,
            emailVerified: MOCK_USER.emailVerified,
            avatarUrl: null,
            createdAt: '2024-01-15T10:00:00',
            coinBalance: MOCK_USER.virtualCurrencyBalance,
            totalGames: MOCK_USER.wins + MOCK_USER.losses,
            wins: MOCK_USER.wins,
            losses: MOCK_USER.losses,
            draws: 3,
            winRate: MOCK_USER.wins / (MOCK_USER.wins + MOCK_USER.losses),
            skillRating: MOCK_USER.skillRating,
            league: 'SILVER',
            rankingPoints: MOCK_USER.skillRating,
            pointsToNextLeague: 50,
            recentGames: [
              {
                opponentUsername: 'MistyWater',
                result: 'WIN',
                date: '2025-05-20T18:30:00',
                matchType: 'RANKED',
                deckName: 'Fire Blaze',
              },
              {
                opponentUsername: 'BrockRock',
                result: 'LOSS',
                date: '2025-05-19T15:10:00',
                matchType: 'PVP',
                deckName: 'Water Surge',
              },
              {
                opponentUsername: 'GaryOak',
                result: 'WIN',
                date: '2025-05-18T20:45:00',
                matchType: 'RANKED',
                deckName: 'Fire Blaze',
              },
              {
                opponentUsername: 'TrainerRed',
                result: 'WIN',
                date: '2025-05-17T21:00:00',
                matchType: 'RANKED',
                deckName: 'Thunder Strike',
              },
              {
                opponentUsername: 'LanceD',
                result: 'LOSS',
                date: '2025-05-16T19:25:00',
                matchType: 'PVP',
                deckName: 'Fire Blaze',
              },
              {
                opponentUsername: 'ErikaFlower',
                result: 'DRAW',
                date: '2025-05-15T14:55:00',
                matchType: 'PVP',
                deckName: 'Grass Control',
              },
              {
                opponentUsername: 'SurgeVolt',
                result: 'WIN',
                date: '2025-05-14T22:10:00',
                matchType: 'RANKED',
                deckName: 'Thunder Strike',
              },
            ],
          },
        })
      ).pipe(delay(environment.mockDelayMs));
    }

    case 'PATCH /api/users/me/username': {
      return of(new HttpResponse({ status: 200, body: null })).pipe(
        delay(environment.mockDelayMs)
      );
    }

    case 'PATCH /api/users/me/avatar': {
      return of(new HttpResponse({ status: 200, body: null })).pipe(
        delay(environment.mockDelayMs)
      );
    }

    default:
      return next(req);
  }
};
