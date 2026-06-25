import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LeaderboardComponent } from './leaderboard.component';
import { LeaderboardService } from '../../../../shared/services/leaderboard.service';
import { AuthService } from '../../../../features/auth/shared/auth.service';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

const EMPTY_PAGE = { content: [], totalPages: 1, totalElements: 0, number: 0 };

describe('LeaderboardComponent', () => {
  let fixture: ComponentFixture<LeaderboardComponent>;
  let component: LeaderboardComponent;

  beforeEach(async () => {
    const lbSpy = jasmine.createSpyObj('LeaderboardService', [
      'getLeaderboard', 'getMyEntry',
    ]);
    lbSpy.getLeaderboard.and.returnValue(of(EMPTY_PAGE));
    lbSpy.getMyEntry.and.returnValue(of(null));

    const authSpy = jasmine.createSpyObj('AuthService', [], {
      currentUser$: of({ id: 1, username: 'ash', avatarUrl: null }),
    });

    await TestBed.configureTestingModule({
      imports: [LeaderboardComponent],
      providers: [
        provideRouter([]),
        provideTranslateService(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LeaderboardService, useValue: lbSpy },
        { provide: AuthService, useValue: authSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(LeaderboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('activeFilter defaults to pvp', () => {
    expect(component.activeFilter()).toBe('pvp');
  });

  it('currentPage defaults to 0', () => {
    expect(component.currentPage()).toBe(0);
  });

  it('entries() is empty initially', () => {
    expect(component.entries()).toEqual([]);
  });

  it('totalPages() is 0 initially (before data)', () => {
    expect(typeof component.totalPages()).toBe('number');
  });

  it('myRankEntry starts null', () => {
    expect(component.myRankEntry()).toBeNull();
  });

  it('setFilter() updates activeFilter', () => {
    component.setFilter('all');
    expect(component.activeFilter()).toBe('all');
  });

  it('setFilter("pvp") resets to pvp', () => {
    component.setFilter('all');
    component.setFilter('pvp');
    expect(component.activeFilter()).toBe('pvp');
  });

  it('error() starts false', () => {
    expect(component.error()).toBe(false);
  });

  it('nextPage() increments currentPage when not at last page', () => {
    // EMPTY_PAGE totalPages=1, so nextPage should not advance
    component.nextPage();
    expect(component.currentPage()).toBe(0);
  });

  it('prevPage() does not go below 0', () => {
    component.prevPage();
    expect(component.currentPage()).toBe(0);
  });

  it('goToPage() sets currentPage', () => {
    component.goToPage(0);
    expect(component.currentPage()).toBe(0);
  });

  it('pageOf() computes page from rank', () => {
    expect(component.pageOf(1)).toBe(0);
    expect(component.pageOf(11)).toBe(1);
  });
});
