import { Directive, ElementRef, OnDestroy, OnInit, inject, input, output } from '@angular/core';

@Directive({
  selector: '[appInfiniteScroll]',
  standalone: true,
})
export class InfiniteScrollDirective implements OnInit, OnDestroy {
  readonly appInfiniteScrollDisabled = input(false);
  readonly loadMore = output<void>();

  private readonly el = inject(ElementRef<Element>);
  private observer: IntersectionObserver | null = null;

  ngOnInit(): void {
    this.observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting && !this.appInfiniteScrollDisabled()) {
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
