import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HomeWallpaperSectionComponent } from './home-wallpaper-section.component';

describe('HomeWallpaperSectionComponent', () => {
  let fixture: ComponentFixture<HomeWallpaperSectionComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomeWallpaperSectionComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(HomeWallpaperSectionComponent);
    fixture.detectChanges();
  });

  it('should be created', () => { expect(fixture.componentInstance).toBeTruthy(); });
});
