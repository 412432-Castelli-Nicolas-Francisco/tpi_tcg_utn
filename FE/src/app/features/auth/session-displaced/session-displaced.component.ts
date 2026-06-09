import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AuthService } from '../shared/auth.service';

@Component({
  selector: 'app-session-displaced',
  standalone: true,
  templateUrl: './session-displaced.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SessionDisplacedComponent {
  private readonly authService = inject(AuthService);
  readonly visible = this.authService.sessionDisplacedByTab;

  useHere(): void {
    this.authService.reinitializeSession();
  }

  close(): void {
    this.authService.dismissTabSession();
  }
}
