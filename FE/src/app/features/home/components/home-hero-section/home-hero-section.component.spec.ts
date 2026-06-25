import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HomeHeroSectionComponent } from './home-hero-section.component';
import { AuthService } from '../../../auth/shared/auth.service';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';

describe('HomeHeroSectionComponent', () => {
  let fixture: ComponentFixture<HomeHeroSectionComponent>;
  let component: HomeHeroSectionComponent;

  beforeEach(async () => {
    const authSpy = jasmine.createSpyObj('AuthService', ['logout'], {
      currentUser$: of(null),
    });

    await TestBed.configureTestingModule({
      imports: [HomeHeroSectionComponent],
      providers: [
        provideTranslateService(),
        { provide: AuthService, useValue: authSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HomeHeroSectionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('displayName defaults to "Trainer" when no user', () => {
    expect(component.displayName()).toBe('Trainer');
  });

  it('particleArray has 25 elements', () => {
    expect(component.particleArray.length).toBe(25);
  });
});
