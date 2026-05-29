import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterModule } from '@angular/router';

import { AuthService } from '../../../features/auth/services/auth.service';
import { SidebarService } from '../../services/sidebar.service';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';

@Component({
  selector: 'app-sidebar',
  imports: [RouterModule, ConfirmModalComponent],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.sidebar-open]': 'isOpen()',
  },
})
export class SidebarComponent {
  private readonly authService = inject(AuthService);
  private readonly sidebarService = inject(SidebarService);

  readonly isOpen = this.sidebarService.isOpen;
  readonly showLogoutModal = signal(false);

  readonly logoutModal = {
    title: 'Sign Out',
    message: 'Are you sure you want to sign out?',
    confirmLabel: 'Sign Out',
    cancelLabel: 'Cancel',
  } as const;

  toggle(): void {
    this.sidebarService.toggle();
  }

  close(): void {
    this.sidebarService.close();
  }

  readonly navItems = [
    { id: 'play', label: 'Play', route: '/launcher/play', icon: 'gamepad' },
    { id: 'cards', label: 'Cards', route: '/launcher/cards', icon: 'layers' },
    { id: 'decks', label: 'Decks', route: '/launcher/decks', icon: 'folder' },
    { id: 'collection', label: 'Collection', route: '/launcher/collection', icon: 'grid' },
    { id: 'shop', label: 'Shop', route: '/launcher/shop', icon: 'shop' },
    { id: 'leaderboard', label: 'Leaderboard', route: '/launcher/leaderboard', icon: 'trophy' },
  ] as const;

  readonly bottomItems = [
    { id: 'settings', label: 'Settings', route: '/launcher/settings', icon: 'settings' },
  ] as const;

  logout(): void {
    this.showLogoutModal.set(true);
  }

  onLogoutConfirm(): void {
    this.authService.logout();
  }

  onLogoutCancel(): void {
    this.showLogoutModal.set(false);
  }
}
