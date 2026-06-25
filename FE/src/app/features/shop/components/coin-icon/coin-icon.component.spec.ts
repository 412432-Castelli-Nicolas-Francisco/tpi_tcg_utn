import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CoinIconComponent } from './coin-icon.component';

describe('CoinIconComponent', () => {
  let fixture: ComponentFixture<CoinIconComponent>;
  let component: CoinIconComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CoinIconComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(CoinIconComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('accentLight defaults', () => { expect(component.accentLight()).toBe('#e8c547'); });
  it('accentDark defaults', () => { expect(component.accentDark()).toBe('#8a6e1a'); });
  it('gradId is unique string', () => { expect(component['gradId']).toMatch(/^coin-grad-\d+$/); });
});
