import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { SocialNotificationService } from './social-notification.service';
import { FriendService } from './friend.service';
import { ChatService } from './chat.service';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';

function makeMsg(body: object) {
  return { body: JSON.stringify(body) } as any;
}

describe('SocialNotificationService', () => {
  let service: SocialNotificationService;
  let friendSpy: jasmine.SpyObj<FriendService>;
  let chatSpy: jasmine.SpyObj<ChatService>;
  let router: Router;

  beforeEach(() => {
    friendSpy = jasmine.createSpyObj('FriendService', [
      'appendRequest', 'markRequestsAsSeen', 'updateFriendPresence',
      'loadFriends', 'updatePresence',
    ], {
      friends: signal([]),
      pendingRequests: signal([]),
    });
    chatSpy = jasmine.createSpyObj('ChatService', ['appendIncoming']);

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: FriendService, useValue: friendSpy },
        { provide: ChatService, useValue: chatSpy },
        SocialNotificationService,
      ],
    });
    service = TestBed.inject(SocialNotificationService);
    router = TestBed.inject(Router);
  });

  it('debe crearse', () => { expect(service).toBeTruthy(); });

  it('disconnect() no lanza error cuando no hay cliente', () => {
    expect(() => service.disconnect()).not.toThrow();
  });

  // ── handleMessage ──────────────────────────────────────────────────────────

  it('handleMessage FRIEND_REQUEST_RECEIVED llama appendRequest', () => {
    const notification = { eventType: 'FRIEND_REQUEST_RECEIVED', fromUsername: 'ash' };
    (service as any).handleMessage(makeMsg(notification));
    expect(friendSpy.appendRequest).toHaveBeenCalledWith(notification as any);
  });

  it('handleMessage FRIEND_REQUEST_ACCEPTED llama loadFriends', () => {
    (service as any).handleMessage(makeMsg({ eventType: 'FRIEND_REQUEST_ACCEPTED' }));
    expect(friendSpy.loadFriends).toHaveBeenCalled();
  });

  it('handleMessage PRESENCE_CHANGED llama updateFriendPresence', () => {
    const notification = {
      eventType: 'PRESENCE_CHANGED',
      username: 'brock',
      presenceStatus: 'ONLINE',
    };
    (service as any).handleMessage(makeMsg(notification));
    expect(friendSpy.updateFriendPresence).toHaveBeenCalled();
  });

  it('handleMessage DIRECT_MESSAGE llama chatService.appendIncoming', () => {
    const notification = { eventType: 'DIRECT_MESSAGE', fromUsername: 'misty', content: 'hola' };
    (service as any).handleMessage(makeMsg(notification));
    expect(chatSpy.appendIncoming).toHaveBeenCalledWith(notification as any);
  });

  it('handleMessage tipo desconocido no lanza error', () => {
    expect(() =>
      (service as any).handleMessage(makeMsg({ eventType: 'UNKNOWN_TYPE' }))
    ).not.toThrow();
  });

  // ── currentState ───────────────────────────────────────────────────────────

  it('currentState() devuelve in_game cuando la ruta empieza con /game', () => {
    spyOnProperty(router, 'url', 'get').and.returnValue('/game/board/123');
    const state = (service as any).currentState();
    expect(state).toBe('in_game');
  });

  it('currentState() devuelve away cuando el documento está oculto', () => {
    spyOnProperty(router, 'url', 'get').and.returnValue('/home');
    spyOnProperty(document, 'visibilityState', 'get').and.returnValue('hidden');
    const state = (service as any).currentState();
    expect(state).toBe('away');
  });

  it('currentState() devuelve away cuando se superó el umbral de inactividad', () => {
    spyOnProperty(router, 'url', 'get').and.returnValue('/home');
    spyOnProperty(document, 'visibilityState', 'get').and.returnValue('visible');
    (service as any).lastActivity = Date.now() - 120_000;
    const state = (service as any).currentState();
    expect(state).toBe('away');
  });

  it('currentState() devuelve active cuando la página es visible y hay actividad reciente', () => {
    spyOnProperty(router, 'url', 'get').and.returnValue('/home');
    spyOnProperty(document, 'visibilityState', 'get').and.returnValue('visible');
    (service as any).lastActivity = Date.now();
    const state = (service as any).currentState();
    expect(state).toBe('active');
  });

  // ── publish ────────────────────────────────────────────────────────────────

  it('publish() encola el mensaje si el cliente no está conectado', () => {
    const mockClient = { connected: false, active: false, publish: jasmine.createSpy() };
    (service as any).client = mockClient;
    service.publish('/topic/test', { action: 'ping' });
    expect(mockClient.publish).not.toHaveBeenCalled();
    expect((service as any).outbox.length).toBe(1);
    expect((service as any).outbox[0].destination).toBe('/topic/test');
  });

  it('publish() envía directo si el cliente está conectado', () => {
    const mockClient = { connected: true, publish: jasmine.createSpy() };
    (service as any).client = mockClient;
    service.publish('/topic/test', { action: 'ping' });
    expect(mockClient.publish).toHaveBeenCalled();
  });

  it('publish() sin cliente (null) no lanza error y encola', () => {
    (service as any).client = null;
    expect(() => service.publish('/topic/test', { x: 1 })).not.toThrow();
    expect((service as any).outbox.length).toBe(1);
  });

  // ── flushOutbox ────────────────────────────────────────────────────────────

  it('flushOutbox() no hace nada con la bandeja vacía', () => {
    const mockClient = { connected: true, publish: jasmine.createSpy() };
    (service as any).client = mockClient;
    (service as any).flushOutbox();
    expect(mockClient.publish).not.toHaveBeenCalled();
  });

  it('flushOutbox() reenvía mensajes pendientes', () => {
    const mockClient = { connected: true, publish: jasmine.createSpy() };
    (service as any).client = mockClient;
    (service as any).outbox.push({ destination: '/app/x', body: { a: 1 } });
    (service as any).outbox.push({ destination: '/app/y', body: { b: 2 } });
    (service as any).flushOutbox();
    expect(mockClient.publish).toHaveBeenCalledTimes(2);
    expect((service as any).outbox.length).toBe(0);
  });

  // ── stopHeartbeat ──────────────────────────────────────────────────────────

  it('stopHeartbeat() no lanza error si no hay intervalo activo', () => {
    (service as any).heartbeatInterval = null;
    expect(() => (service as any).stopHeartbeat()).not.toThrow();
  });

  it('stopHeartbeat() limpia el intervalo activo', () => {
    jasmine.clock().install();
    (service as any).heartbeatInterval = setInterval(() => {}, 1000);
    (service as any).stopHeartbeat();
    expect((service as any).heartbeatInterval).toBeNull();
    jasmine.clock().uninstall();
  });

  // ── connect() early return ─────────────────────────────────────────────────

  it('connect() no crea un nuevo cliente si ya está activo', () => {
    const mockClient = { active: true };
    (service as any).client = mockClient;
    service.connect();
    expect((service as any).client).toBe(mockClient);
  });

  // ── bindActivityTracking ───────────────────────────────────────────────────

  it('bindActivityTracking() no se registra dos veces', () => {
    (service as any).activityBound = true;
    const addSpy = spyOn(window, 'addEventListener');
    (service as any).bindActivityTracking();
    expect(addSpy).not.toHaveBeenCalled();
  });

  // ── disconnect() con cliente activo ───────────────────────────────────────

  it('disconnect() llama deactivate en el cliente', () => {
    const mockClient = { active: true, deactivate: jasmine.createSpy(), connected: false };
    (service as any).client = mockClient;
    service.disconnect();
    expect(mockClient.deactivate).toHaveBeenCalled();
    expect((service as any).client).toBeNull();
  });
});
