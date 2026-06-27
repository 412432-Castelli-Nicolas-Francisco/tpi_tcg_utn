import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HomeComponent } from './home.component';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';

describe('HomeComponent', () => {
  let component: HomeComponent;
  let fixture: ComponentFixture<HomeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTranslateService(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HomeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('adds a preload link for the hero image', () => {
    const link = document.head.querySelector('link[data-home-preload]');
    expect(link).toBeTruthy();
    expect(link?.getAttribute('href')).toBe('/images/estadio.webp');
  });

  it('does not add a second preload link if one already exists', () => {
    // Create a second component — it should not add another link
    const fixture2 = TestBed.createComponent(HomeComponent);
    fixture2.detectChanges();
    const links = document.head.querySelectorAll('link[data-home-preload]');
    expect(links.length).toBe(1);
    fixture2.destroy();
  });
});
