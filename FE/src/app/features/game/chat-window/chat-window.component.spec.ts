import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChatWindowComponent } from './chat-window.component';
import { GameChatService } from '../services/game-chat.service';
import { provideTranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { ComponentRef } from '@angular/core';

function makeChatSpy() {
  return jasmine.createSpyObj<GameChatService>('GameChatService', ['getHistory', 'send']);
}

describe('ChatWindowComponent', () => {
  let fixture: ComponentFixture<ChatWindowComponent>;
  let component: ChatWindowComponent;
  let ref: ComponentRef<ChatWindowComponent>;
  let chatSpy: jasmine.SpyObj<GameChatService>;

  beforeEach(async () => {
    chatSpy = makeChatSpy();
    chatSpy.getHistory.and.returnValue(of({ messages: [] } as any));

    await TestBed.configureTestingModule({
      imports: [ChatWindowComponent],
      providers: [
        provideTranslateService(),
        { provide: GameChatService, useValue: chatSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ChatWindowComponent);
    ref = fixture.componentRef;
    ref.setInput('gameId', 42);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => component.ngOnDestroy());

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('messages() starts empty', () => {
    expect(component.messages()).toEqual([]);
  });

  it('error() starts null', () => {
    expect(component.error()).toBeNull();
  });

  it('sets error when getHistory fails', () => {
    chatSpy.getHistory.and.returnValue(throwError(() => new Error('fail')));
    ref.setInput('gameId', 99);
    component.ngOnInit();
    expect(component.error()).not.toBeNull();
  });

  it('sendMessage() does nothing when inputText is empty', () => {
    component.inputText = '';
    component.sendMessage();
    expect(chatSpy.send).not.toHaveBeenCalled();
  });

  it('sendMessage() does nothing when game is finished', () => {
    ref.setInput('gameFinished', true);
    component.inputText = 'hello';
    component.sendMessage();
    expect(chatSpy.send).not.toHaveBeenCalled();
  });

  it('sendMessage() calls chatService.send and clears inputText on success', () => {
    chatSpy.send.and.returnValue(of({ id: 1, content: 'hello', messageType: 'PLAYER', createdAt: new Date().toISOString() } as any));
    component.inputText = 'hello';
    component.sendMessage();
    expect(chatSpy.send).toHaveBeenCalledWith(42, 'hello');
    expect(component.inputText).toBe('');
  });

  it('sendMessage() sets error on failure', () => {
    chatSpy.send.and.returnValue(throwError(() => ({ error: { message: 'err' } })));
    component.inputText = 'hi';
    component.sendMessage();
    expect(component.error()).toBe('err');
  });
});
