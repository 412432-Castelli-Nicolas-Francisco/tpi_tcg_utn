import { TestBed } from '@angular/core/testing';
import { AnimationService } from './animation.service';

describe('AnimationService', () => {
  let service: AnimationService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(AnimationService);
  });

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('isMotionReduced is a signal', () => {
    expect(typeof service.isMotionReduced()).toBe('boolean');
  });

  it('timeline() returns a gsap timeline', () => {
    const tl = service.timeline();
    expect(tl).toBeTruthy();
    expect(typeof tl.kill).toBe('function');
    tl.kill();
  });

  it('fromTo() returns a gsap tween', () => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    const tween = service.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0 });
    expect(tween).toBeTruthy();
    document.body.removeChild(el);
  });

  it('to() returns a gsap tween', () => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    const tween = service.to(el, { opacity: 1, duration: 0 });
    expect(tween).toBeTruthy();
    document.body.removeChild(el);
  });

  it('set() returns a gsap tween', () => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    const tween = service.set(el, { opacity: 1 });
    expect(tween).toBeTruthy();
    document.body.removeChild(el);
  });

  it('kill() does not throw when given null', () => {
    expect(() => service.kill(null)).not.toThrow();
  });

  it('kill() kills a timeline', () => {
    const tl = service.timeline();
    expect(() => service.kill(tl)).not.toThrow();
  });

  it('killTweensOf() does not throw', () => {
    const el = document.createElement('div');
    expect(() => service.killTweensOf(el)).not.toThrow();
  });
});
