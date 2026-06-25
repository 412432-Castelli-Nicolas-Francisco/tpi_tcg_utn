import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { ProfileService } from './profile.service';

describe('ProfileService', () => {
  let service: ProfileService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ProfileService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('getMyProfile() GETs /api/users/me/profile', () => {
    service.getMyProfile().subscribe();
    http.expectOne('/api/users/me/profile').flush({ username: 'ash' });
  });

  it('getPublicProfile() GETs user by username', () => {
    service.getPublicProfile('misty').subscribe();
    http.expectOne('/api/users/misty').flush({ username: 'misty' });
  });

  it('updateUsername() PATCHes with username', () => {
    service.updateUsername('newname').subscribe();
    const req = http.expectOne('/api/users/me/username');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ username: 'newname' });
    req.flush({});
  });

  it('updateAvatar() PATCHes with avatarDataUrl', () => {
    service.updateAvatar('data:image/png;base64,abc').subscribe();
    const req = http.expectOne('/api/users/me/avatar');
    expect(req.request.body).toEqual({ avatarDataUrl: 'data:image/png;base64,abc' });
    req.flush(null);
  });
});
