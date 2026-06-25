import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { TrainerPlayOverlayService } from './trainer-play-overlay.service';

describe('TrainerPlayOverlayService', () => {
  let service: TrainerPlayOverlayService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(TrainerPlayOverlayService);
  });

  afterEach(() => { service.ngOnDestroy(); });

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('currentPlay() is null initially', () => {
    expect(service.currentPlay()).toBeNull();
  });

  it('enqueue() with empty cardId does nothing', fakeAsync(() => {
    service.enqueue({ cardId: '', side: 'me' });
    tick(4000);
    expect(service.currentPlay()).toBeNull();
  }));

  it('enqueue() sets currentPlay', fakeAsync(() => {
    service.enqueue({ cardId: 'xy1-1', side: 'me' });
    tick(0);
    expect(service.currentPlay()).toEqual({ cardId: 'xy1-1', side: 'me' });
    service.acknowledge();
    tick(4000);
  }));

  it('acknowledge() clears currentPlay and advances queue', fakeAsync(() => {
    service.enqueue({ cardId: 'xy1-1', side: 'me' });
    service.enqueue({ cardId: 'xy1-2', side: 'opponent' });
    tick(0);
    expect(service.currentPlay()?.cardId).toBe('xy1-1');
    service.acknowledge();
    tick(0);
    expect(service.currentPlay()?.cardId).toBe('xy1-2');
    service.acknowledge();
    tick(4000);
  }));

  it('auto-dismisses after timeout', fakeAsync(() => {
    service.enqueue({ cardId: 'card-1', side: 'me' });
    tick(0);
    tick(4000);
    expect(service.currentPlay()).toBeNull();
  }));

  it('enqueueAndWait() resolves after queue drains', fakeAsync(() => {
    let done = false;
    service.enqueueAndWait({ cardId: 'c1', side: 'me' }).then(() => done = true);
    tick(0);
    service.acknowledge();
    tick(0);
    expect(done).toBe(true);
  }));

  it('ngOnDestroy() cleans up', fakeAsync(() => {
    service.enqueue({ cardId: 'c1', side: 'me' });
    service.ngOnDestroy();
    tick();
    expect(service.currentPlay()).toBeNull();
  }));
});
