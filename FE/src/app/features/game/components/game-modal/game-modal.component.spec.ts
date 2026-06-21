import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { GameModalComponent } from './game-modal.component';

@Component({
  imports: [GameModalComponent],
  template: `
    <app-game-modal
      titleId="test-modal-title"
      [dismissible]="dismissible"
      (closed)="onClosed()"
    >
      <h2 game-modal-title id="test-modal-title">Choose a card</h2>
      <button type="button">Action</button>
    </app-game-modal>
  `,
})
class TestHostComponent {
  dismissible = false;
  closeCount = 0;
  onClosed(): void { this.closeCount += 1; }
}

describe('GameModalComponent', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let host: TestHostComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TestHostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders an accessible modal dialog linked to its title', () => {
    const dialog = fixture.debugElement.query(By.css('[role="dialog"]')).nativeElement;

    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-labelledby')).toBe('test-modal-title');
  });

  it('closes with Escape only when dismissible', () => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(host.closeCount).toBe(0);

    host.dismissible = true;
    fixture.detectChanges();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    expect(host.closeCount).toBe(1);
  });

  it('closes from the backdrop only when dismissible', () => {
    host.dismissible = true;
    fixture.detectChanges();

    fixture.debugElement.query(By.css('.game-modal-backdrop')).triggerEventHandler(
      'mousedown',
      { target: fixture.nativeElement.querySelector('.game-modal-backdrop'), currentTarget: fixture.nativeElement.querySelector('.game-modal-backdrop') },
    );

    expect(host.closeCount).toBe(1);
  });
});
