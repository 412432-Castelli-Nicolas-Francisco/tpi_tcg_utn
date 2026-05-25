import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { CardService, MOCK_CARDS } from './card.service';

describe('CardService', () => {
  let service: CardService;
  let originalUseMocks: boolean;
  let originalMockDelayMs: number;

  beforeEach(() => {
    originalUseMocks = environment.useMocks;
    originalMockDelayMs = environment.mockDelayMs;
    environment.useMocks = true;
    environment.mockDelayMs = 0;

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        CardService,
      ],
    });
    service = TestBed.inject(CardService);
  });

  afterEach(() => {
    environment.useMocks = originalUseMocks;
    environment.mockDelayMs = originalMockDelayMs;
  });

  it('should return a mocked card by id', fakeAsync(() => {
    let result = '';

    service.getCardById(MOCK_CARDS[0].id).subscribe(card => {
      result = card.name;
    });
    tick();

    expect(result).toBe(MOCK_CARDS[0].name);
  }));

  it('should emit a 404 error when a mocked card does not exist', fakeAsync(() => {
    let status = 0;

    service.getCardById('missing-card').subscribe({
      error: error => {
        status = error.status;
      },
    });
    tick();

    expect(status).toBe(404);
  }));
});
