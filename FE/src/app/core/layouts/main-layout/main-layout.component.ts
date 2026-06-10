import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  inject,
} from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { TopbarComponent } from '../../components/topbar/topbar.component';
import { FriendsModalComponent } from '../../../features/friends/components/friends-modal/friends-modal.component';
import { FriendsDrawerComponent } from '../../../features/friends/components/friends-drawer/friends-drawer.component';
import { LauncherCanvasService } from '../../services/launcher-canvas.service';
import { LogoutModalService } from '../../services/logout-modal.service';
import { SettingsModalService } from '../../services/settings-modal.service';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { SettingsModalComponent } from '../../../shared/components/settings-modal/settings-modal.component';
import { RouteMusicService } from '../../../shared/services/route-music.service';
import { ShopService } from '../../../shared/services/shop.service';
import { FriendService } from '../../../shared/services/friend.service';
import { SocialNotificationService } from '../../../shared/services/social-notification.service';

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, TopbarComponent, FriendsDrawerComponent, FriendsModalComponent, ConfirmModalComponent, SettingsModalComponent],
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MainLayoutComponent implements OnInit, OnDestroy {
  @ViewChild('bgCanvas', { static: true })
  canvasRef!: ElementRef<HTMLCanvasElement>;

  private readonly launcherCanvasService = inject(LauncherCanvasService);
  readonly friendService = inject(FriendService);
  readonly logoutModalService = inject(LogoutModalService);
  readonly settingsModalService = inject(SettingsModalService);
  private readonly socialNotificationService = inject(SocialNotificationService);

  private readonly _ = inject(RouteMusicService);
  private readonly shopService = inject(ShopService);

  ngOnInit(): void {
    // Call initialize if available on the service; guard and cast to avoid TS error
    (this.launcherCanvasService as any).initialize?.(this.canvasRef.nativeElement);
    this.shopService.getBalance().subscribe({ error: () => {} });
    this.launcherCanvasService.init(this.canvasRef.nativeElement);
    this.friendService.loadFriends();
    this.friendService.loadPendingRequests();
    this.socialNotificationService.connect();
  }

  ngOnDestroy(): void {
    this.socialNotificationService.disconnect();
    this.launcherCanvasService.destroy();
  }
}
