import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

interface ProfileTab {
  id: string;
  label: string;
  route: string;
}

@Component({
  selector: 'app-profile',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TranslatePipe],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileComponent {
  readonly tabs: ProfileTab[] = [
<<<<<<< HEAD
    { id: 'info', label: 'Perfil', route: '/launcher/profile/info' },
    { id: 'decks', label: 'Decks', route: '/launcher/profile/decks' },
    { id: 'collection', label: 'Colección', route: '/launcher/profile/collection' },
=======
    { id: 'info', label: 'PROFILE.TAB_INFO', route: '/launcher/profile/info' },
>>>>>>> e099529 (feat(i18n): translate auth and profile components)
  ];
}