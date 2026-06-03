import { ChangeDetectionStrategy, Component } from '@angular/core';
import { HomeHeroSectionComponent } from './components/home-hero-section/home-hero-section.component';

@Component({
  selector: 'app-home',
  imports: [
    HomeHeroSectionComponent,
  ],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent {}
