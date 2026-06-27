import { TestBed } from '@angular/core/testing';
import { TitleService } from './title.service';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';

describe('TitleService', () => {
  let service: TitleService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideTranslateService(),
        TitleService,
      ],
    });
    service = TestBed.inject(TitleService);
  });

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('init() does not throw', () => {
    expect(() => service.init()).not.toThrow();
  });
});
