import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { WorldChatService } from './world-chat.service';

describe('WorldChatService', () => {
  let service: WorldChatService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(WorldChatService);
  });

  afterEach(() => service.disconnect());

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('incoming is null initially', () => {
    expect(service.incoming()).toBeNull();
  });

  it('incomingPosition is null initially', () => {
    expect(service.incomingPosition()).toBeNull();
  });

  it('send() does nothing when not connected', () => {
    expect(() => service.send('hello')).not.toThrow();
  });

  it('sendPosition() does nothing when not connected', () => {
    expect(() => service.sendPosition(1, 2, 3, 0, 'trainer1')).not.toThrow();
  });

  it('disconnect() clears state without throwing', () => {
    expect(() => service.disconnect()).not.toThrow();
  });
});
