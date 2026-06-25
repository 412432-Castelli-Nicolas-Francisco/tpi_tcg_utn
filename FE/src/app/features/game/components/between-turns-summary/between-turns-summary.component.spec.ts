import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BetweenTurnsSummaryComponent } from './between-turns-summary.component';
import { EventSequencerService } from '../../services/event-sequencer.service';
import { provideTranslateService } from '@ngx-translate/core';
import { computed, signal } from '@angular/core';

describe('BetweenTurnsSummaryComponent', () => {
  let fixture: ComponentFixture<BetweenTurnsSummaryComponent>;
  let component: BetweenTurnsSummaryComponent;

  beforeEach(async () => {
    const seqSpy = jasmine.createSpyObj('EventSequencerService', ['setDispatcher', 'reset'], {
      sequencedEvents: computed(() => []),
      lastSequencedEvent: signal(null),
    });

    await TestBed.configureTestingModule({
      imports: [BetweenTurnsSummaryComponent],
      providers: [
        provideTranslateService(),
        { provide: EventSequencerService, useValue: seqSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BetweenTurnsSummaryComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => component.ngOnDestroy());

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('items() starts empty', () => { expect(component.items()).toEqual([]); });
  it('visible() is false when no items', () => { expect(component.visible()).toBe(false); });
});
