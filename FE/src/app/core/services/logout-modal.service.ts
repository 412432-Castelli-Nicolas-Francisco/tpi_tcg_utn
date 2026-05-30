import { Injectable, inject, signal } from '@angular/core';

import { AuthService } from '../../features/auth/services/auth.service';

@Injectable({ providedIn: 'root' })
export class LogoutModalService {
  private readonly authService = inject(AuthService);

  readonly isOpen = signal(false);

  readonly modalConfig = {
    title: 'Sign Out',
    message: 'Are you sure you want to sign out?',
    confirmLabel: 'Sign Out',
    cancelLabel: 'Cancel',
  } as const;

  show(): void {
    this.isOpen.set(true);
  }

  hide(): void {
    this.isOpen.set(false);
  }

  confirm(): void {
    this.hide();
    this.authService.logout();
  }
}
