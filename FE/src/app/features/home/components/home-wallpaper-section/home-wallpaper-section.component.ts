import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-home-wallpaper-section',
  imports: [],
  templateUrl: './home-wallpaper-section.component.html',
  styleUrl: './home-wallpaper-section.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'home-wallpaper-section' },
})
export class HomeWallpaperSectionComponent {}
