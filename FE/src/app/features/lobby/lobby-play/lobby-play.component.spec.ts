import { ComponentFixture, TestBed } from '@angular/core/testing';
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
    const audioSpy = jasmine.createSpyObj('AudioService', ['play', 'stop']);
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
});
