import { TestBed } from '@angular/core/testing';
import { CardFlightService } from './card-flight.service';

describe('CardFlightService', () => {
  let service: CardFlightService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [CardFlightService] });
    service = TestBed.inject(CardFlightService);
  });

  afterEach(() => service.ngOnDestroy());

  it('should be created', () => { expect(service).toBeTruthy(); });
});
