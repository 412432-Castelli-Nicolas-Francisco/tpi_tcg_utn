import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MulliganBannerComponent } from './mulligan-banner.component';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';

describe('MulliganBannerComponent', () => {
  let fixture: ComponentFixture<MulliganBannerComponent>;
  let component: MulliganBannerComponent;
  let ref: ComponentRef<MulliganBannerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MulliganBannerComponent],
      providers: [provideTranslateService()],
    }).compileComponents();

    fixture = TestBed.createComponent(MulliganBannerComponent);
    ref = fixture.componentRef;
    ref.setInput('side', 'player');
    ref.setInput('count', 2);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => component.ngOnDestroy());

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('side() returns input', () => { expect(component.side()).toBe('player'); });
  it('count() returns input', () => { expect(component.count()).toBe(2); });
  it('extra defaults to 0', () => { expect(component.extra()).toBe(0); });
  it('done output emits', () => {
    let emitted = 0;
    component.done.subscribe(() => emitted++);
    component.done.emit();
    expect(emitted).toBe(1);
  });
});
