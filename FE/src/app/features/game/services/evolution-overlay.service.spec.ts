import { TestBed } from '@angular/core/testing';
import { EvolutionOverlayService } from './evolution-overlay.service';

describe('EvolutionOverlayService', () => {
  let service: EvolutionOverlayService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [EvolutionOverlayService] });
    service = TestBed.inject(EvolutionOverlayService);
  });

  afterEach(() => service.ngOnDestroy());

  it('should be created', () => { expect(service).toBeTruthy(); });
});
