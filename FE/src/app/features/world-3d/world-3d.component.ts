import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { AuthService } from '../auth/shared/auth.service';
import { WorldEngine } from './engine/world-engine';

/**
 * Mundo 3D full-screen. Vive en una ruta top-level (`/world`), FUERA del
 * MainLayoutComponent, para que al entrar Angular destruya el launcher
 * (canvas animado, presencia, animaciones de la Home) y libere CPU/GPU.
 *
 * El WorldEngine (Three.js) se monta sobre el <canvas> y se libera por
 * completo en ngOnDestroy (loop, geometrías, contexto WebGL) → volver a la
 * web no deja memoria/GPU colgada.
 */
@Component({
  selector: 'app-world-3d',
  imports: [TranslatePipe],
  templateUrl: './world-3d.component.html',
  styleUrl: './world-3d.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class World3dComponent implements AfterViewInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('gl');

  /** Oculta el overlay de carga una vez que el engine arrancó. */
  readonly loading = signal(true);

  private engine?: WorldEngine;

  ngAfterViewInit(): void {
    const name = this.auth.getCurrentUser()?.username ?? 'Trainer';
    this.engine = new WorldEngine(this.canvasRef().nativeElement, name);
    this.engine.start();
    this.loading.set(false);
  }

  ngOnDestroy(): void {
    this.engine?.dispose();
    this.engine = undefined;
  }

  /** Vuelve a la web normal. El launcher se re-crea (código cacheado → rápido). */
  exitWorld(): void {
    this.router.navigate(['/launcher/home']);
  }
}
