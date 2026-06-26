import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChatWindowComponent } from './chat-window.component';
import { ChatService } from '../../../../shared/services/chat.service';
import { AuthService } from '../../../auth/shared/auth.service';
import { provideTranslateService } from '@ngx-translate/core';
import { signal, computed } from '@angular/core';
import { ComponentRef } from '@angular/core';
import { of } from 'rxjs';

describe('ChatWindowComponent (friends)', () => {
  let fixture: ComponentFixture<ChatWindowComponent>;
  let component: ChatWindowComponent;
  let ref: ComponentRef<ChatWindowComponent>;
  let chatSpy: jasmine.SpyObj<ChatService>;

  beforeEach(async () => {
    chatSpy = jasmine.createSpyObj('ChatService', ['openChat', 'sendMessage', 'closeChat', 'toggleMinimize'], {
      conversations: computed(() => ({ 7: [] })),
      isChatMinimized: signal(false),
      hasNewWhileMinimized: signal(false),
    });

    const authSpy = jasmine.createSpyObj('AuthService', ['getCurrentUser'], {
      currentUser$: of(null),
    });
    authSpy.getCurrentUser.and.returnValue({ id: 1, username: 'ash' } as any);

    await TestBed.configureTestingModule({
      imports: [ChatWindowComponent],
      providers: [
        provideTranslateService(),
        { provide: ChatService, useValue: chatSpy },
        { provide: AuthService, useValue: authSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ChatWindowComponent);
    ref = fixture.componentRef;
    ref.setInput('friendshipId', 7);
    ref.setInput('friendUsername', 'misty');
    ref.setInput('friendStatus', 'online');
    ref.setInput('friendInitials', 'MI');
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('messages() returns conversation for friendshipId', () => {
    expect(component.messages()).toEqual([]);
  });

  it('currentUserId is set from authService', () => {
    expect(component.currentUserId).toBe(1);
  });

  it('inputText starts empty', () => {
    expect(component.inputText).toBe('');
  });

  it('isMinimized reflects the chat service state', () => {
    expect(component.isMinimized()).toBe(false);
  });

  it('minimize() toggles minimize on the chat service', () => {
    component.minimize();
    expect(chatSpy.toggleMinimize).toHaveBeenCalled();
  });

  it('sendMessage() does nothing when inputText is empty', () => {
    component.inputText = '';
    component.sendMessage();
    expect(chatSpy.sendMessage).not.toHaveBeenCalled();
  });

  it('closed output is accessible', () => {
    let emitted = 0;
    component.closed.subscribe(() => emitted++);
    component.closed.emit();
    expect(emitted).toBe(1);
  });

  // ── ramas adicionales ──────────────────────────────────────────────────────

  it('sendMessage() calls chatService.sendMessage when text is not empty', () => {
    component.inputText = 'Hello!';
    component.sendMessage();
    expect(chatSpy.sendMessage).toHaveBeenCalledWith(7, 'Hello!');
    expect(component.inputText).toBe('');
  });

  it('close() calls chatService.closeChat and emits closed', () => {
    let emitted = 0;
    component.closed.subscribe(() => emitted++);
    component.close();
    expect(chatSpy.closeChat).toHaveBeenCalled();
    expect(emitted).toBe(1);
  });

  it('hasNewWhileMinimized reflects the chat service state', () => {
    expect(component.hasNewWhileMinimized()).toBe(false);
  });
});
