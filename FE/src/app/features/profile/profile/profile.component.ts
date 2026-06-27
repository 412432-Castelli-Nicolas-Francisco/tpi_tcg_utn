import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { NgIconComponent } from '@ng-icons/core';
import { filter, map } from 'rxjs';

interface ProfileTab {
  id: string;
  label: string;
  route: string;
}

@Component({
  selector: 'app-profile',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TranslatePipe, NgIconComponent],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileComponent {
  private readonly router = inject(Router);

  readonly tabs: ProfileTab[] = [
    { id: 'info', label: 'PROFILE.TAB_INFO', route: '/launcher/profile/info' },
  ];

  readonly isPublicMode = toSignal(
    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd),
      map(() => new URL(this.router.url, 'http://x').searchParams.has('user'))
    ),
    { initialValue: new URLSearchParams(window.location.search).has('user') }
  );
}