import { Directive, ElementRef, EventEmitter, Input, OnDestroy, OnInit, Output } from '@angular/core';

@Directive({
  selector: '[appInfiniteScroll]',
  standalone: true,
})
export class InfiniteScrollDirective implements OnInit, OnDestroy {
  @Input() appInfiniteScrollDisabled = false;
  @Output() loadMore = new EventEmitter<void>();

  private observer: IntersectionObserver | null = null;

  constructor(private el: ElementRef<Element>) {}

  ngOnInit(): void {
    this.observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting && !this.appInfiniteScrollDisabled) {
        this.loadMore.emit();
      }
    });
    this.observer.observe(this.el.nativeElement);
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    this.observer = null;
  }
}
