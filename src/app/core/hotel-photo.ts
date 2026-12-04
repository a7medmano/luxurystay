import { Component, ElementRef, computed, effect, inject, input, signal, OnDestroy } from '@angular/core';
import { Hotel } from './models';
import { Photo, PhotoService } from './photo.service';

@Component({
  selector: 'app-hotel-photo',
  template: `
    @if (shown().src) {
      <img [src]="shown().src" [alt]="alt()" loading="lazy" decoding="async" (error)="broken.set(true)">
    }
    @if (credit() && shown().credit) {
      <a class="credit" [href]="shown().page" target="_blank" rel="noopener"
         (click)="$event.stopPropagation()" [title]="shown().credit!">{{ shown().real ? 'Photo' : 'Illustrative photo' }}: {{ shown().credit }}</a>
    }`,
  styles: [`
    :host { display: block; position: relative; width: 100%; height: 100%; overflow: hidden; background: #14141a; }
    img { width: 100%; height: 100%; object-fit: cover; display: block; animation: fadein .45s ease both; }
    @keyframes fadein { from { opacity: 0; } to { opacity: 1; } }
    .credit {
      position: absolute; right: 8px; bottom: 7px; z-index: 2;
      max-width: calc(100% - 16px);
      font-size: 9.5px; font-weight: 600; letter-spacing: .01em; line-height: 1.3;
      color: #e9e9f0; background: rgba(5, 5, 9, .62);
      backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
      border: 1px solid rgba(255, 255, 255, .12);
      padding: 3px 8px; border-radius: 999px;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      transition: background .2s, border-color .2s;
    }
    .credit:hover { background: rgba(5, 5, 9, .9); border-color: rgba(139, 92, 246, .6); }
  `],
})
export class HotelPhoto implements OnDestroy {
  h = input.required<Hotel>();
  credit = input(true);
  wide = input(false);

  private ps = inject(PhotoService);
  private el = inject(ElementRef);
  private real = signal<Photo | null>(null);
  private visible = signal(false);
  private io?: IntersectionObserver;

  broken = signal(false);

  alt = computed(() => this.h().name + (this.shown().real ? '' : ' (illustrative photo)'));
  shown = computed<Photo>(() => {
    if (this.broken()) return { src: '', real: false };
    return this.real() ?? this.ps.baked(this.h()) ?? this.ps.fallback(this.h());
  });

  constructor() {
    this.io = new IntersectionObserver(es => {
      if (es.some(e => e.isIntersecting)) { this.visible.set(true); this.io?.disconnect(); }
    }, { rootMargin: '300px' });
    this.io.observe(this.el.nativeElement);

    effect(() => {
      const h = this.h();
      this.real.set(null); this.broken.set(false);
      if (!this.visible() || !this.ps.ready() || this.ps.baked(h)) return;
      this.ps.real(h).then(p => { if (this.h().id === h.id) this.real.set(p); });
    });
  }

  ngOnDestroy() { this.io?.disconnect(); }
}
