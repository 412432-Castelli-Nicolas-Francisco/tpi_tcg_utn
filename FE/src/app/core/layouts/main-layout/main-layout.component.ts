import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { TopbarComponent } from '../../components/topbar/topbar.component';
import { FriendsDrawerComponent } from '../../../features/friends/components/friends-drawer/friends-drawer.component';
import { LogoutModalService } from '../../services/logout-modal.service';
import { SettingsModalService } from '../../services/settings-modal.service';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { SettingsModalComponent } from '../../../shared/components/settings-modal/settings-modal.component';
import { RouteMusicService } from '../../../shared/services/route-music.service';

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, TopbarComponent, FriendsDrawerComponent, ConfirmModalComponent, SettingsModalComponent],
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MainLayoutComponent {
  readonly logoutModalService = inject(LogoutModalService);
  readonly settingsModalService = inject(SettingsModalService);

  private readonly _ = inject(RouteMusicService);
}
