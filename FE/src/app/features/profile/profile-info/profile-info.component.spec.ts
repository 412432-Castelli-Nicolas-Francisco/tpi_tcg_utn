import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProfileInfoComponent } from './profile-info.component';
import { ProfileService } from '../services/profile.service';
import { AuthService } from '../../auth/shared/auth.service';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { signal } from '@angular/core';
import { Subject } from 'rxjs';

function makeProfile() {
  return {
    username: 'ash',
    avatarUrl: null,
    rankingPoints: 1200,
    pointsToNextLeague: 300,
    league: 'SILVER',
    recentGames: [
      { id: 1, result: 'WIN',  opponentUsername: 'misty', createdAt: new Date().toISOString() },
      { id: 2, result: 'LOSS', opponentUsername: 'brock', createdAt: new Date().toISOString() },
    ],
  } as any;
}

describe('ProfileInfoComponent', () => {
  let fixture: ComponentFixture<ProfileInfoComponent>;
  let component: ProfileInfoComponent;
  let profileSpy: jasmine.SpyObj<ProfileService>;
  let queryParamSubject: Subject<any>;

  beforeEach(async () => {
    queryParamSubject = new Subject();
    profileSpy = jasmine.createSpyObj('ProfileService', ['getMyProfile', 'getPublicProfile', 'updateUsername', 'updateAvatar']);
    profileSpy.getMyProfile.and.returnValue(of(makeProfile()));
    profileSpy.getPublicProfile.and.returnValue(of({ username: 'misty', avatarUrl: null } as any));

    const authSpy = jasmine.createSpyObj('AuthService', ['patchCurrentUser'], {
      currentUser$: of(null),
    });

    await TestBed.configureTestingModule({
      imports: [ProfileInfoComponent],
      providers: [
        provideRouter([]),
        provideTranslateService(),
        { provide: ProfileService, useValue: profileSpy },
        { provide: AuthService, useValue: authSpy },
        {
          provide: ActivatedRoute,
          useValue: { queryParamMap: queryParamSubject.asObservable() },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProfileInfoComponent);
    component = fixture.componentInstance;
    // Trigger the constructor subscription
    queryParamSubject.next({ get: () => null }); // no ?user param → load my profile
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('rankProgress() returns 0 when profile is null', () => {
    // Before profile loads fully
    component.profile.set(null);
    expect(component.rankProgress()).toBe(0);
  });

  it('rankProgress() returns percentage when profile is set', () => {
    component.profile.set(makeProfile());
    expect(component.rankProgress()).toBeGreaterThan(0);
  });

  it('filterActual defaults to "todas"', () => {
    expect(component.filterActual()).toBe('todas');
  });

  it('cambiarFiltro() updates filterActual', () => {
    component.cambiarFiltro('victoria');
    expect(component.filterActual()).toBe('victoria');
  });

  it('partidasFiltradas() returns all games when filter is "todas"', () => {
    component.profile.set(makeProfile());
    component.cambiarFiltro('todas');
    expect(component.partidasFiltradas().length).toBe(2);
  });

  it('partidasFiltradas() filters to WIN games', () => {
    component.profile.set(makeProfile());
    component.cambiarFiltro('victoria');
    expect(component.partidasFiltradas().every((g: any) => g.result === 'WIN')).toBe(true);
  });

  it('displayAvatar() returns avatarPreview when set', () => {
    component.avatarPreview.set('data:img/png;base64,abc');
    expect(component.displayAvatar()).toBe('data:img/png;base64,abc');
  });

  it('loads public profile when ?user param is present', () => {
    queryParamSubject.next({ get: (k: string) => k === 'user' ? 'misty' : null });
    expect(profileSpy.getPublicProfile).toHaveBeenCalledWith('misty');
  });

  it('sets error when getMyProfile fails', () => {
    profileSpy.getMyProfile.and.returnValue(throwError(() => new Error('fail')));
    queryParamSubject.next({ get: () => null });
    expect(component.error()).not.toBeNull();
  });
});
