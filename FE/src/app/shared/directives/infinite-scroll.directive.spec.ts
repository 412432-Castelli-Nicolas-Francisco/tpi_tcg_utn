import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { InfiniteScrollDirective } from './infinite-scroll.directive';

@Component({
  template: `<div appInfiniteScroll [appInfiniteScrollDisabled]="disabled" (loadMore)="onLoad()"></div>`,
  standalone: true,
  imports: [InfiniteScrollDirective],
})
class HostComponent {
  disabled = false;
  loaded = 0;
  onLoad() { this.loaded++; }
}

describe('InfiniteScrollDirective', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let capturedCallback: IntersectionObserverCallback;
  let mockObserveTarget: Element | null;
  let disconnected: boolean;

  beforeEach(() => {
    capturedCallback = null!;
    mockObserveTarget = null;
    disconnected = false;

    (window as any).IntersectionObserver = class MockIO {
      constructor(cb: IntersectionObserverCallback) { capturedCallback = cb; }
      observe(el: Element) { mockObserveTarget = el; }
      disconnect() { disconnected = true; }
    };

    TestBed.configureTestingModule({ imports: [HostComponent] });
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    delete (window as any).IntersectionObserver;
  });

  it('creates an IntersectionObserver and observes the element', () => {
    expect(capturedCallback).toBeTruthy();
    expect(mockObserveTarget).toBeTruthy();
  });

  it('emits loadMore when entry is intersecting and not disabled', () => {
    capturedCallback([{ isIntersecting: true } as IntersectionObserverEntry], {} as any);
    expect(host.loaded).toBe(1);
  });

  it('does NOT emit loadMore when disabled', () => {
    host.disabled = true;
    fixture.detectChanges();
    capturedCallback([{ isIntersecting: true } as IntersectionObserverEntry], {} as any);
    expect(host.loaded).toBe(0);
  });

  it('does NOT emit loadMore when not intersecting', () => {
    capturedCallback([{ isIntersecting: false } as IntersectionObserverEntry], {} as any);
    expect(host.loaded).toBe(0);
  });

  it('disconnects observer on destroy', () => {
    fixture.destroy();
    expect(disconnected).toBe(true);
  });
});
