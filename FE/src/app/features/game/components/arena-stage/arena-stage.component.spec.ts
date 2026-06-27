import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ArenaStageComponent } from './arena-stage.component';

@Component({
  imports: [ArenaStageComponent],
  template: `
    <app-arena-stage>
      <button slot="hand" data-testid="projected-card">Card</button>
    </app-arena-stage>
  `,
})
class ArenaStageTestHostComponent {}

describe('ArenaStageComponent pointer hit-testing', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ArenaStageComponent],
    }).compileComponents();
  });

  it('allows pointer events to pass through transparent layout zones', () => {
    const fixture = TestBed.createComponent(ArenaStageComponent);
    fixture.detectChanges();

    const zone = fixture.nativeElement.querySelector('.zone--hand') as HTMLElement;

    expect(getComputedStyle(zone).pointerEvents).toBe('none');
  });

  it('restores pointer input on the real content projected into a zone', () => {
    const fixture = TestBed.createComponent(ArenaStageTestHostComponent);
    fixture.detectChanges();

    const card = fixture.nativeElement.querySelector('[data-testid="projected-card"]') as HTMLElement;

    expect(getComputedStyle(card).pointerEvents).toBe('auto');
  });

  it('keeps full-screen overlay layers transparent to pointer input', () => {
    const fixture = TestBed.createComponent(ArenaStageComponent);
    fixture.detectChanges();

    const overlay = fixture.nativeElement.querySelector('.layer--overlays') as HTMLElement;

    expect(getComputedStyle(overlay).pointerEvents).toBe('none');
  });

  it('keeps the interactive board on a flat hit-testing plane', () => {
    const fixture = TestBed.createComponent(ArenaStageComponent);
    fixture.detectChanges();

    const stage = fixture.nativeElement.querySelector('.stage-tilt') as HTMLElement;
    const style = getComputedStyle(stage);

    expect(style.transform).toBe('none');
    expect(style.transformStyle).toBe('flat');
  });
});
