import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { PrivateRoomComponent } from './private-room.component';
import { MatchmakingService } from '../../services/matchmaking.service';
import { DeckService } from '../../../../shared/services/deck.service';
import { DeckListItem } from '../../../../shared/models/card.models';
import { AuthService } from '../../../auth/shared/auth.service';
import { provideTranslateService } from '@ngx-translate/core';

describe('PrivateRoomComponent', () => {
  let component: PrivateRoomComponent;
  let fixture: ComponentFixture<PrivateRoomComponent>;
  let eventsSignal: ReturnType<typeof signal<null>>;

  const deckServiceMock = {
    getMyDecks: jasmine.createSpy('getMyDecks').and.returnValue(of([])),
    toggleFavorite: jasmine.createSpy('toggleFavorite').and.returnValue(of(true)),
  };

  function buildMatchmakingMock() {
    eventsSignal = signal(null as any);
    return {
      events: eventsSignal,
      startPve: jasmine.createSpy('startPve'),
      findMatch: jasmine.createSpy('findMatch'),
      cancelSearch: jasmine.createSpy('cancelSearch'),
      createRoom: jasmine.createSpy('createRoom').and.returnValue(of(roomResponse('ABC123', 1))),
      joinRoom: jasmine.createSpy('joinRoom').and.returnValue(of(roomResponse('XYZ999', 2))),
      markRoomReady: jasmine.createSpy('markRoomReady').and.returnValue(
        of({ ...roomResponse('XYZ999', 2), gameId: 55, status: 'ACTIVE' })
      ),
      getRoom: jasmine.createSpy('getRoom'),
      disconnectWs: jasmine.createSpy('disconnectWs'),
    };
  }

  let matchmakingServiceMock: ReturnType<typeof buildMatchmakingMock>;
  const authServiceMock = {
    getCurrentUser: jasmine.createSpy('getCurrentUser').and.returnValue({ id: 1 }),
  };

  function roomResponse(code: string, memberCount: number) {
    return {
      roomId: 1,
      code,
      status: 'WAITING',
      expiresAt: new Date().toISOString(),
      gameId: null,
      members: Array.from({ length: memberCount }, (_, index) => ({
        userId: index + 1,
        ready: false,
      })),
    };
  }

  beforeEach(async () => {
    deckServiceMock.getMyDecks.calls.reset();
    deckServiceMock.getMyDecks.and.returnValue(of([]));
    matchmakingServiceMock = buildMatchmakingMock();

    await TestBed.configureTestingModule({
      imports: [PrivateRoomComponent],
      providers: [
        provideRouter([]),
        provideTranslateService(),
        { provide: MatchmakingService, useValue: matchmakingServiceMock },
        { provide: DeckService, useValue: deckServiceMock },
        { provide: AuthService, useValue: authServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PrivateRoomComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('roomMode should default to "create"', () => {
    expect(component.roomMode()).toBe('create');
  });

  it('roomMode should toggle to "join"', () => {
    component.roomMode.set('join');
    expect(component.roomMode()).toBe('join');
  });

  it('roomMode should toggle back to "create"', () => {
    component.roomMode.set('join');
    component.roomMode.set('create');
    expect(component.roomMode()).toBe('create');
  });

  it('isWaiting should start as false', () => {
    expect(component.isWaiting()).toBeFalse();
  });

  it('isJoining should start as false', () => {
    expect(component.isJoining()).toBeFalse();
  });

  it('onCreateRoom should not call createRoom when no deck is selected', () => {
    component.onCreateRoom();
    expect(matchmakingServiceMock.createRoom).not.toHaveBeenCalled();
  });

  it('onCreateRoom should set roomCode and isWaiting on success', () => {
    component.selectedDeckId.set(3);
    component.onCreateRoom();
    expect(matchmakingServiceMock.createRoom).toHaveBeenCalledWith(3);
    expect(component.roomCode()).toBe('ABC123');
    expect(component.isWaiting()).toBeTrue();
  });

  it('onJoinRoom should not call joinRoom when no deck is selected', () => {
    component.inputCode.set('XYZ999');
    component.onJoinRoom();
    expect(matchmakingServiceMock.joinRoom).not.toHaveBeenCalled();
  });

  it('onJoinRoom should not call joinRoom when code is empty', () => {
    component.selectedDeckId.set(3);
    component.inputCode.set('');
    component.onJoinRoom();
    expect(matchmakingServiceMock.joinRoom).not.toHaveBeenCalled();
  });

  it('onJoinRoom should call joinRoom with trimmed code and deckId', () => {
    component.selectedDeckId.set(3);
    component.inputCode.set('XYZ999');
    component.onJoinRoom();
    expect(matchmakingServiceMock.joinRoom).toHaveBeenCalledWith('XYZ999', 3);
  });

  it('setInputCode should uppercase and truncate to 6 chars', () => {
    component.setInputCode('abcdefgh');
    expect(component.inputCode()).toBe('ABCDEF');
  });

  it('onBack should emit the back output', () => {
    spyOn(component.back, 'emit');
    component.onBack();
    expect(component.back.emit).toHaveBeenCalled();
  });

  it('should auto-select first valid deck with cardCount === 60', async () => {
    const validDeck: DeckListItem = { id: 20, name: 'Full Deck', cardCount: 60 } as DeckListItem;
    deckServiceMock.getMyDecks.and.returnValue(of([validDeck]));

    fixture = TestBed.createComponent(PrivateRoomComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.selectedDeckId()).toBe(20);
  });

  it('should navigate to game when ROOM_READY event arrives', () => {
    const router = TestBed.inject(Router);
    spyOn(router, 'navigate');
    component.roomCode.set('ABC123');
    eventsSignal.set({
      eventType: 'ROOM_READY',
      payload: { ...roomResponse('ABC123', 2), gameId: 77, status: 'ACTIVE' },
    } as any);
    fixture.detectChanges();
    expect(router.navigate).toHaveBeenCalledWith(['/game', 77]);
  });
});
