import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TrainerPlayBannerComponent } from './trainer-play-banner.component';
import { CardService } from '../../../../shared/services/card.service';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { ComponentRef } from '@angular/core';

describe('TrainerPlayBannerComponent', () => {
  let fixture: ComponentFixture<TrainerPlayBannerComponent>;
  let component: TrainerPlayBannerComponent;
  let ref: ComponentRef<TrainerPlayBannerComponent>;

  beforeEach(async () => {
    const cardSpy = jasmine.createSpyObj('CardService', ['getCardById']);
    cardSpy.getCardById.and.returnValue(of(null));

    await TestBed.configureTestingModule({
      imports: [TrainerPlayBannerComponent],
      providers: [
        provideTranslateService(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CardService, useValue: cardSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TrainerPlayBannerComponent);
    ref = fixture.componentRef;
    ref.setInput('cardId', 'xy1-1');
    ref.setInput('side', 'me');
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => component.ngOnDestroy());

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('cardId() returns input', () => { expect(component.cardId()).toBe('xy1-1'); });
  it('side() returns input', () => { expect(component.side()).toBe('me'); });
  it('card starts null', () => { expect(component.card()).toBeNull(); });
  it('done output emits', () => {
    let emitted = 0;
    component.done.subscribe(() => emitted++);
    component.done.emit();
    expect(emitted).toBe(1);
  });
});
