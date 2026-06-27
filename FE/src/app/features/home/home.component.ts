import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { HomeHeroSectionComponent } from './components/home-hero-section/home-hero-section.component';
import { HomeNewsSectionComponent } from './components/home-news-section/home-news-section.component';

@Component({
  selector: 'app-home',
  imports: [
    HomeHeroSectionComponent,
    HomeNewsSectionComponent,
  ],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent {
  // Arranca la descarga del fondo hero en paralelo con el render del chunk lazy
  // del componente, para que el background CSS no espere al primer paint.
  private readonly document = inject(DOCUMENT);

  constructor() {
    const head = this.document.head;
    if (head && !head.querySelector('link[data-home-preload]')) {
      const link = this.document.createElement('link');
      link.rel = 'preload';
      link.as = 'image';
      link.href = '/images/estadio.webp';
      link.setAttribute('data-home-preload', '');
      head.appendChild(link);
    }
  }
}
