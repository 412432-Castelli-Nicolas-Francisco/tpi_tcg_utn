import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NotificationCenterComponent } from './notification-center.component';
import { WebSocketService } from '../game-board/websocket.service';
import { EventSequencerService } from '../services/event-sequencer.service';
import { provideTranslateService } from '@ngx-translate/core';
import { signal, computed } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

describe('NotificationCenterComponent', () => {
  let fixture: ComponentFixture<NotificationCenterComponent>;
  let component: NotificationCenterComponent;

  beforeEach(async () => {
    const wsSpy = jasmine.createSpyObj('WebSocketService', ['disconnect'], {
      state: signal(null),
      lastEvent: signal(null),
      events: signal([]),
      lastDamage: signal(null),
      lastKO: signal(null),
      lastAttackDeclared: signal(null),
      lastStatusTick: signal(null),
      lastStatusApplied: signal(null),
      lastHeal: signal(null),
    });

    const sequencerSpy = jasmine.createSpyObj('EventSequencerService', ['setDispatcher', 'reset'], {
      sequencedEvents: computed(() => []),
      lastSequencedEvent: signal(null),
    });

    await TestBed.configureTestingModule({
      imports: [NotificationCenterComponent],
      providers: [
        provideTranslateService(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: WebSocketService, useValue: wsSpy },
        { provide: EventSequencerService, useValue: sequencerSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(NotificationCenterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => component.ngOnDestroy());

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('toasts() starts empty', () => {
    expect(component.toasts()).toEqual([]);
  });
});
