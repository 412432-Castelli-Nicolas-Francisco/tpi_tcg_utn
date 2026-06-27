import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TitleService } from './core/services/title.service';
import { SessionDisplacedComponent } from './features/auth/session-displaced/session-displaced.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, SessionDisplacedComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class App {
  private readonly _ = inject(TitleService).init();
}
