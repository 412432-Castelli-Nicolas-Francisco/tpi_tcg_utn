import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GameOverModalComponent } from './game-over-modal.component';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

describe('GameOverModalComponent', () => {
  let fixture: ComponentFixture<GameOverModalComponent>;
  let component: GameOverModalComponent;
  let ref: ComponentRef<GameOverModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GameOverModalComponent],
      providers: [
        provideRouter([]),
        provideTranslateService(),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(GameOverModalComponent);
    ref = fixture.componentRef;
    ref.setInput('winnerId', 1);
    ref.setInput('reason', 'PRIZE_TAKEN');
    ref.setInput('myUserId', 1);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('isWinner() is true when winnerId === myUserId', () => { expect(component.isWinner()).toBe(true); });
  it('isWinner() is false when ids differ', () => {
    ref.setInput('winnerId', 2);
    fixture.detectChanges();
    expect(component.isWinner()).toBe(false);
  });
  it('isRanked() is false for PVE default', () => { expect(component.isRanked()).toBe(false); });
  it('isRanked() is true when matchType is QUEUE', () => {
    ref.setInput('matchType', 'QUEUE');
    fixture.detectChanges();
    expect(component.isRanked()).toBe(true);
  });
  it('matchResult defaults to null', () => { expect(component.matchResult()).toBeNull(); });
});
