import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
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

  // ── ramas adicionales ──────────────────────────────────────────────────────

  it('onCreateRoom() sets error on API failure', () => {
    component.selectedDeckId.set(3);
    matchmakingServiceMock.createRoom.and.returnValue(throwError(() => ({ error: { message: 'Room failed' } })));
    component.onCreateRoom();
    expect(component.error()).toBe('Room failed');
  });

  it('onCreateRoom() uses default error when no message', () => {
    component.selectedDeckId.set(3);
    matchmakingServiceMock.createRoom.and.returnValue(throwError(() => ({})));
    component.onCreateRoom();
    expect(component.error()).toBe('Could not create room.');
  });

  it('onJoinRoom() sets error on API failure with message', () => {
    component.selectedDeckId.set(3);
    component.inputCode.set('XYZ999');
    matchmakingServiceMock.joinRoom.and.returnValue(throwError(() => ({ error: { message: 'Room full' } })));
    component.onJoinRoom();
    expect(component.error()).toBe('Room full');
    expect(component.isJoining()).toBeFalse();
  });

  it('onJoinRoom() uses default error when no message', () => {
    component.selectedDeckId.set(3);
    component.inputCode.set('XYZ999');
    matchmakingServiceMock.joinRoom.and.returnValue(throwError(() => ({})));
    component.onJoinRoom();
    expect(component.error()).toBe('Invalid room code or room is full.');
  });

  it('onDeckSelected() updates selectedDeckId', () => {
    component.onDeckSelected(42);
    expect(component.selectedDeckId()).toBe(42);
  });

  it('onFavoriteChanged() updates deck isFavorite', () => {
    component.decks.set([
      { id: 1, name: 'A', cardCount: 60, isFavorite: false } as DeckListItem,
      { id: 2, name: 'B', cardCount: 60, isFavorite: true } as DeckListItem,
    ]);
    deckServiceMock.toggleFavorite.and.returnValue(of(true));
    component.onFavoriteChanged(1);
    expect(component.decks()[0].isFavorite).toBeTrue();
    expect(component.decks()[1].isFavorite).toBeFalse();
  });

  it('onFavoriteChanged() sets error on failure', () => {
    deckServiceMock.toggleFavorite.and.returnValue(throwError(() => new Error('fail')));
    component.onFavoriteChanged(1);
    expect(component.error()).toBe('Could not update favorite deck.');
  });

  it('onCopyCode() does nothing when roomCode is null', () => {
    component.roomCode.set(null);
    spyOn(navigator.clipboard, 'writeText');
    component.onCopyCode();
    expect(navigator.clipboard.writeText).not.toHaveBeenCalled();
  });

  it('onCopyCode() copies code and sets copied=true', fakeAsync(() => {
    component.roomCode.set('COPY01');
    spyOn(navigator.clipboard, 'writeText').and.returnValue(Promise.resolve());
    component.onCopyCode();
    tick();
    expect(component.copied()).toBeTrue();
    tick(2000);
    expect(component.copied()).toBeFalse();
  }));

  it('getInitialDeckId prefers isFavorite deck', () => {
    const decks: DeckListItem[] = [
      { id: 1, name: 'A', cardCount: 60, isFavorite: false, isValid: true } as DeckListItem,
      { id: 2, name: 'B', cardCount: 60, isFavorite: true, isValid: true } as DeckListItem,
    ];
    deckServiceMock.getMyDecks.and.returnValue(of(decks));
    fixture = TestBed.createComponent(PrivateRoomComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    expect(component.selectedDeckId()).toBe(2);
  });

  it('deckService error sets error signal', () => {
    deckServiceMock.getMyDecks.and.returnValue(throwError(() => new Error('load fail')));
    fixture = TestBed.createComponent(PrivateRoomComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    expect(component.error()).toBe('Could not load decks.');
  });

  it('ROOM_STATE_CHANGED event updates room when code matches', () => {
    component.roomCode.set('ABC123');
    eventsSignal.set({
      eventType: 'ROOM_STATE_CHANGED',
      payload: { ...roomResponse('ABC123', 2), gameId: null, status: 'WAITING' },
    } as any);
    fixture.detectChanges();
    expect(component.room()?.code).toBe('ABC123');
  });

  it('ROOM_STATE_CHANGED event ignored when code differs', () => {
    component.roomCode.set('XXXXXX');
    eventsSignal.set({
      eventType: 'ROOM_STATE_CHANGED',
      payload: { ...roomResponse('ABC123', 2), gameId: null, status: 'WAITING' },
    } as any);
    fixture.detectChanges();
    expect(component.room()).toBeNull();
  });

  it('ROOM_CANCELLED event sets error when code matches', () => {
    component.roomCode.set('ABC123');
    eventsSignal.set({
      eventType: 'ROOM_CANCELLED',
      payload: { ...roomResponse('ABC123', 1), gameId: null, status: 'CANCELLED' },
    } as any);
    fixture.detectChanges();
    expect(component.error()).toBe('The room was cancelled.');
  });

  it('ROOM_EXPIRED event sets error when code matches', () => {
    component.roomCode.set('ABC123');
    eventsSignal.set({
      eventType: 'ROOM_EXPIRED',
      payload: { ...roomResponse('ABC123', 1), gameId: null, status: 'EXPIRED' },
    } as any);
    fixture.detectChanges();
    expect(component.error()).toBe('The room expired.');
  });

  it('ROOM_CANCELLED event ignored when code differs', () => {
    component.roomCode.set('XXXXXX');
    eventsSignal.set({
      eventType: 'ROOM_CANCELLED',
      payload: { ...roomResponse('ABC123', 1), gameId: null, status: 'CANCELLED' },
    } as any);
    fixture.detectChanges();
    expect(component.error()).toBeNull();
  });

  it('onReady() does nothing when roomCode is null', () => {
    component.roomCode.set(null);
    component.onReady();
    expect(matchmakingServiceMock.markRoomReady).not.toHaveBeenCalled();
  });

  it('onReady() navigates to game when room is active', () => {
    const router = TestBed.inject(Router);
    spyOn(router, 'navigate');
    component.roomCode.set('XYZ999');
    component.room.set({ ...roomResponse('XYZ999', 2), gameId: null } as any);
    component.onReady();
    expect(matchmakingServiceMock.markRoomReady).toHaveBeenCalledWith('XYZ999');
    expect(router.navigate).toHaveBeenCalledWith(['/game', 55]);
  });

  it('onReady() sets error on failure', () => {
    component.roomCode.set('XYZ999');
    component.room.set({ ...roomResponse('XYZ999', 2), gameId: null } as any);
    matchmakingServiceMock.markRoomReady.and.returnValue(throwError(() => ({ error: { message: 'Not ready' } })));
    component.onReady();
    expect(component.error()).toBe('Not ready');
  });
});
