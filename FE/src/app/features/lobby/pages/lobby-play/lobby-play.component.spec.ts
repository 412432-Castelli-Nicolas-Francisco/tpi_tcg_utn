import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LobbyPlayComponent } from './lobby-play.component';
import { PvEModeComponent } from '../../components/pve-mode/pve-mode.component';
import { RankedModeComponent } from '../../components/ranked-mode/ranked-mode.component';
import { PrivateRoomComponent } from '../../components/private-room/private-room.component';
import { MatchmakingService } from '../../services/matchmaking.service';
import { DeckService } from '../../../../shared/services/deck.service';
import { signal } from '@angular/core';
import { of } from 'rxjs';

// ── Stub components (avoid pulling real sub-component dependencies) ──────────

@Component({ selector: 'app-pve-mode', standalone: true, template: '' })
class PvEModeStub {}

@Component({ selector: 'app-ranked-mode', standalone: true, template: '' })
class RankedModeStub {}

@Component({ selector: 'app-private-room', standalone: true, template: '' })
class PrivateRoomStub {}

// ── Mocks ────────────────────────────────────────────────────────────────────

const matchmakingMock = {
  events: signal(null),
  startPve: jasmine.createSpy('startPve'),
  findMatch: jasmine.createSpy('findMatch'),
  cancelSearch: jasmine.createSpy('cancelSearch'),
  createRoom: jasmine.createSpy('createRoom'),
  joinRoom: jasmine.createSpy('joinRoom'),
  disconnectWs: jasmine.createSpy('disconnectWs'),
};

const deckMock = {
  getMyDecks: jasmine.createSpy('getMyDecks').and.returnValue(of([])),
};

// ── Suite ────────────────────────────────────────────────────────────────────

describe('LobbyPlayComponent', () => {
  let component: LobbyPlayComponent;
  let fixture: ComponentFixture<LobbyPlayComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LobbyPlayComponent],
      providers: [
        provideRouter([]),
        { provide: MatchmakingService, useValue: matchmakingMock },
        { provide: DeckService, useValue: deckMock },
      ],
    })
      .overrideComponent(LobbyPlayComponent, {
        set: {
          imports: [PvEModeStub, RankedModeStub, PrivateRoomStub],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(LobbyPlayComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should start with no mode selected', () => {
    expect(component.selectedMode()).toBeNull();
  });

  it('should select pve mode', () => {
    component.selectMode('pve');
    expect(component.selectedMode()).toBe('pve');
  });

  it('should select ranked mode', () => {
    component.selectMode('ranked');
    expect(component.selectedMode()).toBe('ranked');
  });

  it('should select private mode', () => {
    component.selectMode('private');
    expect(component.selectedMode()).toBe('private');
  });

  it('should return to null mode on goBack()', () => {
    component.selectMode('pve');
    component.goBack();
    expect(component.selectedMode()).toBeNull();
  });

  it('should have 3 mode cards defined', () => {
    expect(component.modes.length).toBe(3);
    const ids = component.modes.map((m) => m.id);
    expect(ids).toContain('pve');
    expect(ids).toContain('ranked');
    expect(ids).toContain('private');
  });
});
