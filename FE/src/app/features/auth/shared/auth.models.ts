export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface User {
  id: number;
  email: string;
  username: string;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  virtualCurrencyBalance: number;
  skillRating: number;
  wins: number;
  losses: number;
  draws: number;
  experienceTotal: number;
  accountLevel: number;
  league: 'BRONZE' | 'SILVER' | 'GOLD' | 'DIAMOND' | 'CRIMSON' | 'IRIDESCENT';
  avatarUrl: string | null;
}

export interface LoginRequest {
  usernameOrEmail: string;
  password: string;
  rememberMe: boolean;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface VerifyEmailRequest {
  email: string;
  code: string;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export interface LoginResponseTokens {
  requires2FA: false;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface LoginResponseChallenge {
  requires2FA: true;
  verificationToken: string;
}

export type LoginResponse = LoginResponseTokens | LoginResponseChallenge;

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  email: string;
  code: string;
  newPassword: string;
}
