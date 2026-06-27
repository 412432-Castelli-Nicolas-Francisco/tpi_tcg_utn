import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { LobbyPlayComponent } from './lobby-play.component';
import { AudioService } from '../../../shared/services/audio.service';
import { GameService } from '../../game/game-board/game.service';
import { DeckService } from '../../../shared/services/deck.service';
import { provideTranslateService } from '@ngx-translate/core';
import { signal, computed } from '@angular/core';
import { of } from 'rxjs';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

describe('LobbyPlayComponent', () => {
  let fixture: ComponentFixture<LobbyPlayComponent>;
  let component: LobbyPlayComponent;

  beforeEach(async () => {
    const audioSpy = jasmine.createSpyObj('AudioService', ['play', 'stop', 'playSfxWithDuck', 'playSfx']);
    const gameSpy = jasmine.createSpyObj('GameService', ['loadActiveGame', 'clearActiveGame'], {
      activeGame: signal(null),
    });
    const deckSpy = jasmine.createSpyObj('DeckService', ['getMyDecks'], {
      decks: computed(() => []),
    });
    deckSpy.getMyDecks.and.returnValue(of([]));

    await TestBed.configureTestingModule({
      imports: [LobbyPlayComponent],
      providers: [
        provideTranslateService(),
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AudioService, useValue: audioSpy },
        { provide: GameService, useValue: gameSpy },
        { provide: DeckService, useValue: deckSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(LobbyPlayComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => component.ngOnDestroy());

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('selectedMode starts null', () => { expect(component.selectedMode()).toBeNull(); });

  it('transitioningMode starts null', () => { expect(component.transitioningMode()).toBeNull(); });

  it('showRankedGuide starts false', () => { expect(component.showRankedGuide()).toBe(false); });

  it('modes has 3 entries', () => { expect(component.modes.length).toBe(3); });

  it('headerKeys().title is LOBBY.TITLE when no mode selected', () => {
    expect(component.headerKeys().title).toBe('LOBBY.TITLE');
  });

  it('headerKeys() changes when mode is selected', () => {
    component.selectedMode.set('ranked');
    expect(component.headerKeys().title).toContain('RANKED');
  });

  // ── ramas adicionales ──────────────────────────────────────────────────────

  it('selectMode() does nothing when id is null', () => {
    // null id => guard returns immediately, transitioningMode stays null
    component.selectMode(null);
    expect(component.transitioningMode()).toBeNull();
  });

  it('selectMode() does nothing when already transitioning', () => {
    component.transitioningMode.set('pve');
    const before = component.transitioningMode();
    component.selectMode('ranked');
    expect(component.transitioningMode()).toBe(before);
  });

  it('selectMode() sets transitioningMode and triggers transition', fakeAsync(() => {
    component.selectMode('pve');
    expect(component.transitioningMode()).toBe('pve');
    tick(1025);
    expect(component.selectedMode()).toBe('pve');
    expect(component.transitioningMode()).toBeNull();
  }));

  it('selectMode() with ranked calls getMyDecks', fakeAsync(() => {
    const deckSvc = TestBed.inject(DeckService) as jasmine.SpyObj<DeckService>;
    component.selectMode('ranked');
    expect(deckSvc.getMyDecks).toHaveBeenCalled();
    tick(1025);
  }));

  it('completeModeTransition() does nothing when id is null', () => {
    const event = { target: {}, currentTarget: {}, animationName: 'selected-mode-transition' } as any;
    component.completeModeTransition(null, event);
    expect(component.selectedMode()).toBeNull();
  });

  it('completeModeTransition() does nothing when transitioning mode differs', () => {
    component.transitioningMode.set('pve');
    const target = {};
    const event = { target, currentTarget: target, animationName: 'selected-mode-transition' } as any;
    component.completeModeTransition('ranked', event);
    expect(component.selectedMode()).toBeNull();
  });

  it('completeModeTransition() does nothing when event target differs from currentTarget', () => {
    component.transitioningMode.set('pve');
    const event = { target: {}, currentTarget: {}, animationName: 'selected-mode-transition' } as any;
    component.completeModeTransition('pve', event);
    expect(component.selectedMode()).toBeNull();
  });

  it('completeModeTransition() does nothing when animationName differs', () => {
    component.transitioningMode.set('pve');
    const target = {};
    const event = { target, currentTarget: target, animationName: 'other-animation' } as any;
    component.completeModeTransition('pve', event);
    expect(component.selectedMode()).toBeNull();
  });

  it('completeModeTransition() finishes transition when all conditions match', () => {
    component.transitioningMode.set('pve');
    const target = {};
    const event = { target, currentTarget: target, animationName: 'selected-mode-transition' } as any;
    component.completeModeTransition('pve', event);
    expect(component.selectedMode()).toBe('pve');
    expect(component.transitioningMode()).toBeNull();
  });

  it('goBack() resets mode signals', () => {
    component.selectedMode.set('ranked');
    component.transitioningMode.set('ranked');
    component.goBack();
    expect(component.selectedMode()).toBeNull();
    expect(component.transitioningMode()).toBeNull();
  });
});
