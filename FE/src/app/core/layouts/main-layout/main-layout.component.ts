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
import { FriendsDrawerComponent } from '../../../features/friends/components/friends-drawer/friends-drawer.component';
import { LauncherCanvasService } from '../../services/launcher-canvas.service';
import { LogoutModalService } from '../../services/logout-modal.service';
import { SettingsModalService } from '../../services/settings-modal.service';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { SettingsModalComponent } from '../../../shared/components/settings-modal/settings-modal.component';

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, TopbarComponent, FriendsDrawerComponent, ConfirmModalComponent, SettingsModalComponent],
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MainLayoutComponent implements OnInit, OnDestroy {
  @ViewChild('bgCanvas', { static: true })
  canvasRef!: ElementRef<HTMLCanvasElement>;

  private readonly launcherCanvasService = inject(LauncherCanvasService);
  readonly logoutModalService = inject(LogoutModalService);
  readonly settingsModalService = inject(SettingsModalService);

  ngOnInit(): void {}

  ngOnDestroy(): void {}
}
