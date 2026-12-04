import { AfterViewInit, Directive, ElementRef, OnDestroy, inject } from '@angular/core';

/** Fades a block in when it first scrolls into view. Skipped for reduced motion. */
@Directive({ selector: '[appReveal]' })
export class Reveal implements AfterViewInit, OnDestroy {
  private el = inject<ElementRef<HTMLElement>>(ElementRef);
  private io?: IntersectionObserver;

  ngAfterViewInit() {
    const node = this.el.nativeElement;
    if (typeof IntersectionObserver === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    node.classList.add('reveal');
    this.io = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (e.isIntersecting) { node.classList.add('in'); this.io?.disconnect(); }
      }
    }, { rootMargin: '0px 0px -6% 0px' });
    this.io.observe(node);
  }

  ngOnDestroy() { this.io?.disconnect(); }
}
