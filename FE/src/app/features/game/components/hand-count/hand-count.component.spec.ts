import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HandCountComponent } from './hand-count.component';
import { ComponentRef } from '@angular/core';

describe('HandCountComponent', () => {
  let fixture: ComponentFixture<HandCountComponent>;
  let component: HandCountComponent;
  let ref: ComponentRef<HandCountComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HandCountComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(HandCountComponent);
    ref = fixture.componentRef;
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('count defaults to 0', () => { expect(component.count()).toBe(0); });
  it('visibleCount() is min(count, 7)', () => {
    ref.setInput('count', 10);
    fixture.detectChanges();
    expect(component.visibleCount()).toBe(7);
  });
  it('visibleCount() equals count when count <= 7', () => {
    ref.setInput('count', 5);
    fixture.detectChanges();
    expect(component.visibleCount()).toBe(5);
  });
  it('cardIndices() length matches visibleCount', () => {
    ref.setInput('count', 4);
    fixture.detectChanges();
    expect(component.cardIndices().length).toBe(4);
  });
});
