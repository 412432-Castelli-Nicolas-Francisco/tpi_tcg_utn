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

import { SidebarComponent } from '../../components/sidebar/sidebar.component';
import { TopbarComponent } from '../../components/topbar/topbar.component';
import { LauncherCanvasService } from '../../services/launcher-canvas.service';
import { LogoutModalService } from '../../services/logout-modal.service';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, SidebarComponent, TopbarComponent, ConfirmModalComponent],
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MainLayoutComponent implements OnInit, OnDestroy {
  @ViewChild('bgCanvas', { static: true })
  canvasRef!: ElementRef<HTMLCanvasElement>;

  private readonly launcherCanvasService = inject(LauncherCanvasService);
  readonly logoutModalService = inject(LogoutModalService);

  ngOnInit(): void {
    this.launcherCanvasService.init(this.canvasRef.nativeElement);
  }

  ngOnDestroy(): void {
    this.launcherCanvasService.destroy();
  }
}
