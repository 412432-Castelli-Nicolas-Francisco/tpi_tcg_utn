import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  ViewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProfileService, RecentGame, UserProfile } from '../services/profile.service';

const DEMO_GAMES: RecentGame[] = [
  { opponentUsername: 'MistyWater',  result: 'WIN',  date: '2025-05-20T18:30:00', matchType: 'RANKED', deckName: 'Fire Blaze'    },
  { opponentUsername: 'BrockRock',   result: 'LOSS', date: '2025-05-19T15:10:00', matchType: 'PVP',    deckName: 'Water Surge'   },
  { opponentUsername: 'GaryOak',     result: 'WIN',  date: '2025-05-18T20:45:00', matchType: 'RANKED', deckName: 'Fire Blaze'    },
  { opponentUsername: 'TrainerRed',  result: 'WIN',  date: '2025-05-17T21:00:00', matchType: 'RANKED', deckName: 'Thunder Strike' },
  { opponentUsername: 'LanceD',      result: 'LOSS', date: '2025-05-16T19:25:00', matchType: 'PVP',    deckName: 'Fire Blaze'    },
  { opponentUsername: 'ErikaFlower', result: 'DRAW', date: '2025-05-15T14:55:00', matchType: 'PVP',    deckName: 'Grass Control' },
  { opponentUsername: 'SurgeVolt',   result: 'WIN',  date: '2025-05-14T22:10:00', matchType: 'RANKED', deckName: 'Thunder Strike' },
];

@Component({
  selector: 'app-profile-info',
  templateUrl: './profile-info.component.html',
  styleUrl: './profile-info.component.css',
  imports: [DatePipe, DecimalPipe, FormsModule],
})
export class ProfileInfoComponent {
  @ViewChild('avatarInput') avatarInput!: ElementRef<HTMLInputElement>;

  private readonly profileService = inject(ProfileService);
  private readonly destroyRef     = inject(DestroyRef);

  readonly profile    = signal<UserProfile | null>(null);
  readonly loading    = signal(true);
  readonly error      = signal<string | null>(null);

  // Avatar
  readonly avatarSaving  = signal(false);
  readonly avatarPreview = signal<string | null>(null);

  // Username edit
  readonly editingUsername = signal(false);
  readonly usernameInput   = signal('');
  readonly usernameSaving  = signal(false);
  readonly usernameError   = signal<string | null>(null);

  readonly displayAvatar = computed(() =>
    this.avatarPreview() ?? this.profile()?.avatarUrl ?? null
  );

  readonly leagueConfig: Record<string, { icon: string; label: string; color: string }> = {
    BRONZE: { icon: '🥉', label: 'Bronze', color: '#cd7f32' },
    SILVER: { icon: '🥈', label: 'Silver', color: '#c0c0c0' },
    GOLD:   { icon: '🥇', label: 'Gold',   color: '#c9a227' },
  };

  constructor() {
    // Llamar en injection context garantiza que las actualizaciones de signals
    // disparen el change detection de OnPush correctamente.
    this.profileService.getMyProfile()
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (data) => {
          const resolved: UserProfile = {
            ...data,
            recentGames: data.recentGames?.length ? data.recentGames : DEMO_GAMES,
          };
          this.profile.set(resolved);
          this.usernameInput.set(data.username);
          this.loading.set(false);
        },
        error: () => {
          this.error.set('Could not load profile. Please try again.');
          this.loading.set(false);
        },
      });
  }

  // ── Avatar ───────────────────────────────────────────────────────────────

  triggerAvatarPicker(): void {
    this.avatarInput.nativeElement.click();
  }

  onAvatarSelected(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      this.avatarPreview.set(dataUrl);
      this.saveAvatar(dataUrl);
    };
    reader.readAsDataURL(file);
  }

  private saveAvatar(dataUrl: string): void {
    this.avatarSaving.set(true);
    this.profileService.updateAvatar(dataUrl)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.avatarSaving.set(false);
          const p = this.profile();
          if (p) this.profile.set({ ...p, avatarUrl: dataUrl });
        },
        error: () => {
          this.avatarSaving.set(false);
          this.avatarPreview.set(null);
        },
      });
  }

  // ── Username ──────────────────────────────────────────────────────────────

  startEditUsername(): void {
    this.usernameError.set(null);
    this.editingUsername.set(true);
  }

  cancelEditUsername(): void {
    this.usernameInput.set(this.profile()?.username ?? '');
    this.usernameError.set(null);
    this.editingUsername.set(false);
  }

  saveUsername(): void {
    const value = this.usernameInput().trim();
    if (!value || value === this.profile()?.username) {
      this.editingUsername.set(false);
      return;
    }
    this.usernameSaving.set(true);
    this.usernameError.set(null);
    this.profileService.updateUsername(value)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          const p = this.profile();
          if (p) this.profile.set({ ...p, username: value });
          this.usernameSaving.set(false);
          this.editingUsername.set(false);
        },
        error: (err) => {
          this.usernameSaving.set(false);
          this.usernameError.set(
            err.status === 409 ? 'Username already taken.' : 'Could not save. Try again.'
          );
        },
      });
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  winRatePct(p: UserProfile): string {
    return (p.winRate * 100).toFixed(0) + '%';
  }
}
