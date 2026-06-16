import { ChangeDetectionStrategy, Component } from '@angular/core';
import { HomeHeroSectionComponent } from './components/home-hero-section/home-hero-section.component';
import { HomeNewsSection } from './components/home-news-section/home-news-section';

@Component({
  selector: 'app-home',
  imports: [
    HomeHeroSectionComponent,
    HomeNewsSection,
  ],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent {}
