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
  let conversationsSignal: ReturnType<typeof signal<Record<number, any[]>>>;

  beforeEach(async () => {
    conversationsSignal = signal<Record<number, any[]>>({ 7: [] });
    chatSpy = jasmine.createSpyObj('ChatService', ['openChat', 'sendMessage', 'closeChat', 'toggleMinimize'], {
      conversations: computed(() => conversationsSignal()),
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

  // ── parseDate / formatTime / formatDateLabel / showDateDivider ────────────

  it('formatTime() retorna hora formateada para string ISO', () => {
    const time = component.formatTime('2026-06-25T20:05:45.123456');
    expect(typeof time).toBe('string');
    expect(time.length).toBeGreaterThan(0);
  });

  it('formatTime() retorna cadena vacía para fecha inválida', () => {
    const time = component.formatTime('invalid-date');
    expect(time).toBe('');
  });

  it('formatDateLabel() retorna Hoy para la fecha de hoy', () => {
    const todayAr = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });
    const now = `${todayAr}T12:00:00.000`;
    const label = component.formatDateLabel(now);
    expect(label).toBe('Hoy');
  });

  it('formatDateLabel() retorna Ayer para ayer', () => {
    const yesterdayAr = new Date(Date.now() - 86_400_000).toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });
    const yesterday = `${yesterdayAr}T12:00:00.000`;
    const label = component.formatDateLabel(yesterday);
    expect(label).toBe('Ayer');
  });

  it('formatDateLabel() retorna la fecha formateada para fechas antiguas', () => {
    const label = component.formatDateLabel('2020-01-15T12:00:00.000');
    expect(typeof label).toBe('string');
    expect(label.length).toBeGreaterThan(0);
    expect(label).not.toBe('Hoy');
    expect(label).not.toBe('Ayer');
  });

  it('formatDateLabel() retorna cadena vacía para fecha inválida', () => {
    const label = component.formatDateLabel('not-a-date');
    expect(label).toBe('');
  });

  it('parseDate() maneja array de timestamp', () => {
    const d = (component as any).parseDate([2026, 6, 25, 20, 5, 45]);
    expect(d instanceof Date).toBeTrue();
    expect(isNaN(d.getTime())).toBeFalse();
  });

  it('parseDate() retorna NaN para null/undefined', () => {
    const d = (component as any).parseDate(null);
    expect(isNaN(d.getTime())).toBeTrue();
  });

  it('showDateDivider() retorna true para el primer mensaje', () => {
    conversationsSignal.set({ 7: [
      { createdAt: '2026-06-25T12:00:00.000', content: 'hello', senderId: 1 },
      { createdAt: '2026-06-25T13:00:00.000', content: 'world', senderId: 2 },
    ]});
    fixture.detectChanges();
    expect(component.showDateDivider(0)).toBeTrue();
  });

  it('showDateDivider() retorna false si el día es igual al anterior', () => {
    conversationsSignal.set({ 7: [
      { createdAt: '2026-06-25T12:00:00.000', content: 'a', senderId: 1 },
      { createdAt: '2026-06-25T14:00:00.000', content: 'b', senderId: 2 },
    ]});
    fixture.detectChanges();
    expect(component.showDateDivider(1)).toBeFalse();
  });

  it('showDateDivider() retorna true si el día cambió', () => {
    conversationsSignal.set({ 7: [
      { createdAt: '2026-06-24T12:00:00.000', content: 'a', senderId: 1 },
      { createdAt: '2026-06-25T14:00:00.000', content: 'b', senderId: 2 },
    ]});
    fixture.detectChanges();
    expect(component.showDateDivider(1)).toBeTrue();
  });
});
