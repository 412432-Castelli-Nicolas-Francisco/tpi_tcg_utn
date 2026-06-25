import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PrizeStackComponent } from './prize-stack.component';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';

describe('PrizeStackComponent', () => {
  let fixture: ComponentFixture<PrizeStackComponent>;
  let component: PrizeStackComponent;
  let ref: ComponentRef<PrizeStackComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PrizeStackComponent],
      providers: [provideTranslateService()],
    }).compileComponents();

    fixture = TestBed.createComponent(PrizeStackComponent);
    ref = fixture.componentRef;
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('count defaults to 0', () => { expect(component.count()).toBe(0); });

  it('canTake defaults to false', () => { expect(component.canTake()).toBe(false); });

  it('side defaults to opponent', () => { expect(component.side()).toBe('opponent'); });

  it('pileIndexes() length matches count', () => {
    ref.setInput('count', 3);
    fixture.detectChanges();
    expect(component.pileIndexes().length).toBe(3);
  });

  it('takePrize output emits', () => {
    let emitted = 0;
    component.takePrize.subscribe(() => emitted++);
    component.takePrize.emit();
    expect(emitted).toBe(1);
  });
});
