import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { NgIconComponent } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthService } from '../../../auth/shared/auth.service';

@Component({
  selector: 'app-home-hero-section',
  imports: [RouterLink, NgIconComponent, TranslatePipe],
  templateUrl: './home-hero-section.component.html',
  styleUrl: './home-hero-section.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'home-hero-section' },
})
export class HomeHeroSectionComponent {
  private readonly authService = inject(AuthService);

  readonly currentUser = toSignal(this.authService.currentUser$, { initialValue: null });
  readonly displayName = computed(() => this.currentUser()?.username ?? 'Trainer');

  readonly particleArray = Array.from({ length: 25 }, (_, i) => i);
}
