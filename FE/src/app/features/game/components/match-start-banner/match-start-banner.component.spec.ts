import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatchStartBannerComponent } from './match-start-banner.component';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';

describe('MatchStartBannerComponent', () => {
  let fixture: ComponentFixture<MatchStartBannerComponent>;
  let component: MatchStartBannerComponent;
  let ref: ComponentRef<MatchStartBannerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MatchStartBannerComponent],
      providers: [provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(MatchStartBannerComponent);
    ref = fixture.componentRef;
    ref.setInput('firstSide', 'me');
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => component.ngOnDestroy());

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('firstSide() returns input', () => { expect(component.firstSide()).toBe('me'); });
  it('turnNumber defaults to 1', () => { expect(component.turnNumber()).toBe(1); });
  it('done output emits', () => {
    let emitted = 0;
    component.done.subscribe(() => emitted++);
    component.done.emit();
    expect(emitted).toBe(1);
  });
});
