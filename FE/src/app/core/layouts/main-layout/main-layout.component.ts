import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, startWith } from 'rxjs';
import { TranslatePipe } from '@ngx-translate/core';
import { NgIconComponent } from '@ng-icons/core';

import { TopbarComponent } from '../../components/topbar/topbar.component';
import { FriendsDrawerComponent } from '../../../features/friends/components/friends-drawer/friends-drawer.component';
import { ChatWindowComponent } from '../../../features/friends/components/chat-window/chat-window.component';
import { MessageNotificationComponent } from '../../../features/friends/components/message-notification/message-notification.component';
import { LauncherCanvasService } from '../../services/launcher-canvas.service';
import { LogoutModalService } from '../../services/logout-modal.service';
import { SettingsModalService } from '../../services/settings-modal.service';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { SettingsModalComponent } from '../../../shared/components/settings-modal/settings-modal.component';
import { RouteMusicService } from '../../../shared/services/route-music.service';
import { ShopService } from '../../../shared/services/shop.service';
import { ChatService } from '../../../shared/services/chat.service';
import { FriendService } from '../../../shared/services/friend.service';
import { SocialNotificationService } from '../../../shared/services/social-notification.service';
import { LAUNCHER_ENTRY_KEY } from '../../../features/auth/shared/auth.service';

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, TopbarComponent, FriendsDrawerComponent, ChatWindowComponent, MessageNotificationComponent, ConfirmModalComponent, SettingsModalComponent, TranslatePipe, NgIconComponent],
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MainLayoutComponent implements OnInit, OnDestroy {
  @ViewChild('bgCanvas', { static: true })
  canvasRef!: ElementRef<HTMLCanvasElement>;

  private readonly launcherCanvasService = inject(LauncherCanvasService);
  readonly friendService = inject(FriendService);
  readonly chatService = inject(ChatService);
  readonly logoutModalService = inject(LogoutModalService);
  readonly settingsModalService = inject(SettingsModalService);
  private readonly socialNotificationService = inject(SocialNotificationService);
  readonly showEntryTransition = signal(false);
  /** En rutas con contenido denso se throttlean las animaciones ambientales (topbar, shimmers)
      a ~30fps: siguen visibles pero generan la mitad de frames, así la GPU no se clava
      recomponiendo cientos de capas con sombra en cada vsync. */
  readonly fxReduced = signal(false);
  readonly entryParticles = Array.from({ length: 22 }, (_, index) => index);
  private entryTransitionTimer: ReturnType<typeof setTimeout> | null = null;

  readonly activeChatFriend = computed(() => {
    const friendshipId = this.chatService.activeFriendshipId();
    return friendshipId !== null
      ? this.friendService.friends().find(f => f.id === friendshipId) ?? null
      : null;
  });

  private readonly _ = inject(RouteMusicService);
  private readonly shopService = inject(ShopService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  /** Rutas con mucho contenido que tapan el fondo: ahí se pausa el canvas animado. */
  private static readonly CANVAS_PAUSED_ROUTES = ['/collection', '/decks', '/shop'];

  ngOnInit(): void {
    if (sessionStorage.getItem(LAUNCHER_ENTRY_KEY) === 'true') {
      sessionStorage.removeItem(LAUNCHER_ENTRY_KEY);
      this.showEntryTransition.set(true);
      this.entryTransitionTimer = setTimeout(() => {
        this.showEntryTransition.set(false);
        this.entryTransitionTimer = null;
      }, 560);
    }
    // Call initialize if available on the service; guard and cast to avoid TS error
    (this.launcherCanvasService as any).initialize?.(this.canvasRef.nativeElement);
    this.shopService.getBalance().subscribe({ error: () => {} });
    this.launcherCanvasService.init(this.canvasRef.nativeElement);
    this.syncCanvasWithRoute();
    this.friendService.loadFriends();
    this.friendService.loadPendingRequests();
    this.chatService.loadUnreadCounts();
    this.socialNotificationService.connect();
  }

  ngOnDestroy(): void {
    if (this.entryTransitionTimer) clearTimeout(this.entryTransitionTimer);
    this.launcherCanvasService.destroy();
  }

  @HostListener('document:click')
  closeContextMenu(): void {
    this.friendService.closeContextMenu();
  }

  contextMenuViewProfile(): void {
    const state = this.friendService.contextMenuState();
    if (!state) return;
    this.friendService.closeContextMenu();
    this.router.navigate(['/launcher/profile/info'], { queryParams: { user: state.friend.username } });
    this.friendService.closeDrawer();
  }

  contextMenuRemove(): void {
    const state = this.friendService.contextMenuState();
    if (!state) return;
    this.friendService.pendingContextRemoveFriend.set(state.friend);
    this.friendService.closeContextMenu();
  }

  confirmContextRemove(): void {
    const friend = this.friendService.pendingContextRemoveFriend();
    if (!friend) return;
    this.friendService.pendingContextRemoveFriend.set(null);
    this.friendService.removeFriend(friend.id);
  }

  cancelContextRemove(): void {
    this.friendService.pendingContextRemoveFriend.set(null);
  }

  /** Pausa el canvas en rutas con contenido denso; lo reanuda en el resto. */
  private syncCanvasWithRoute(): void {
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        startWith(null),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        const url = this.router.url;
        const covered = MainLayoutComponent.CANVAS_PAUSED_ROUTES.some(r => url.startsWith(r));
        this.fxReduced.set(covered);
        if (covered) {
          this.launcherCanvasService.pause();
        } else {
          this.launcherCanvasService.resume();
        }
      });
  }
}
