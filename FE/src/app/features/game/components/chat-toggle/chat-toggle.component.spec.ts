import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChatToggleComponent } from './chat-toggle.component';
import { ComponentRef } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';

describe('ChatToggleComponent', () => {
  let fixture: ComponentFixture<ChatToggleComponent>;
  let component: ChatToggleComponent;
  let ref: ComponentRef<ChatToggleComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChatToggleComponent],
      providers: [provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(ChatToggleComponent);
    ref = fixture.componentRef;
    ref.setInput('gameId', 42);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('gameId() returns input', () => { expect(component.gameId()).toBe(42); });
  it('isOpen starts false', () => { expect(component.isOpen()).toBe(false); });
  it('gameFinished defaults to false', () => { expect(component.gameFinished()).toBe(false); });
  it('unreadCount starts 0', () => { expect(component.unreadCount()).toBe(0); });
  it('opened output emits', () => {
    let emitted = 0;
    component.opened.subscribe(() => emitted++);
    component.opened.emit();
    expect(emitted).toBe(1);
  });
});
