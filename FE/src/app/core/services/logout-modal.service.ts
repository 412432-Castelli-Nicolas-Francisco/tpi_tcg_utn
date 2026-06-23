import { Injectable, inject, signal } from '@angular/core';

import { AuthService } from '../../features/auth/shared/auth.service';

@Injectable({ providedIn: 'root' })
export class LogoutModalService {
  private readonly authService = inject(AuthService);

  readonly isOpen = signal(false);

  readonly modalConfig = {
    title: 'LOGOUT.CONFIRM_TITLE',
    message: 'LOGOUT.CONFIRM_MESSAGE',
    confirmLabel: 'LOGOUT.CONFIRM_YES',
    cancelLabel: 'LOGOUT.CONFIRM_NO',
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
