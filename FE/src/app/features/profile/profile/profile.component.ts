import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

interface ProfileTab {
  id: string;
  label: string;
  route: string;
}

@Component({
  selector: 'app-profile',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileComponent {
  readonly tabs: ProfileTab[] = [
    { id: 'info', label: 'Perfil', route: '/launcher/profile/info' },
    { id: 'decks', label: 'Decks', route: '/launcher/profile/decks' },
    { id: 'collection', label: 'Colección', route: '/launcher/profile/collection' },
  ];
}