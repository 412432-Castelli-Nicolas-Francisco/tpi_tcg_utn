import { Directive, ElementRef, Output, EventEmitter, OnInit, OnDestroy, Input } from '@angular/core';

@Directive({
  selector: '[appInfiniteScroll]',
  standalone: true,
})
export class InfiniteScrollDirective implements OnInit, OnDestroy {
  @Input() set appInfiniteScrollDisabled(value: boolean) {
    this.disabled = value;
  }
  @Output() loadMore = new EventEmitter<void>();

  private observer: IntersectionObserver | null = null;
  private disabled = false;

  constructor(private element: ElementRef<HTMLElement>) {}

  ngOnInit() {
    this.observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (entry.isIntersecting && !this.disabled) {
          this.loadMore.emit();
        }
      },
      { threshold: 0.1 }
    );

    this.observer.observe(this.element.nativeElement);
  }

  ngOnDestroy() {
    this.observer?.disconnect();
  }
}