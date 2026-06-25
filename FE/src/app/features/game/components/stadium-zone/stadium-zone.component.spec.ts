import { ComponentFixture, TestBed } from '@angular/core/testing';
import { StadiumZoneComponent } from './stadium-zone.component';
import { CardService } from '../../../../shared/services/card.service';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { ComponentRef } from '@angular/core';

describe('StadiumZoneComponent', () => {
  let fixture: ComponentFixture<StadiumZoneComponent>;
  let component: StadiumZoneComponent;
  let ref: ComponentRef<StadiumZoneComponent>;

  beforeEach(async () => {
    const cardSpy = jasmine.createSpyObj('CardService', ['getCardById', 'getCardsPageSummary']);
    cardSpy.getCardById.and.returnValue(of(null));

    await TestBed.configureTestingModule({
      imports: [StadiumZoneComponent],
      providers: [
        provideTranslateService(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CardService, useValue: cardSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(StadiumZoneComponent);
    ref = fixture.componentRef;
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('cardId defaults to null', () => { expect(component.cardId()).toBeNull(); });

  it('side defaults to player', () => { expect(component.side()).toBe('player'); });

  it('card starts null', () => { expect(component.card()).toBeNull(); });

  it('isLoading starts false', () => { expect(component.isLoading()).toBe(false); });

  it('requestedCardId reflects cardId input', () => {
    ref.setInput('cardId', 'xy1-1');
    fixture.detectChanges();
    expect(component.requestedCardId()).toBe('xy1-1');
  });

  it('zoomRequested output emits', () => {
    const vals: string[] = [];
    component.zoomRequested.subscribe((v: string) => vals.push(v));
    component.zoomRequested.emit('xy1-1');
    expect(vals).toEqual(['xy1-1']);
  });
});
