import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterModule } from '@angular/router';

import { AuthService } from '../../../features/auth/services/auth.service';
import { SidebarService } from '../../services/sidebar.service';

@Component({
  selector: 'app-sidebar',
  imports: [RouterModule],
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
    if (confirm('Sign out of Codemon?')) {
      this.authService.logout();
    }
  }
}
