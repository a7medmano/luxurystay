import { Component, computed, input, signal } from '@angular/core';
import { Hotel, Photo } from './models';

@Component({
  selector: 'app-hotel-photo',
  template: `
    @if (shown().url) {
      <img [src]="shown().url" [alt]="alt()" loading="lazy" decoding="async" (error)="broken.set(true)">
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
export class HotelPhoto {
  h = input.required<Hotel>();
  credit = input(true);
  wide = input(false);

  broken = signal(false);
  alt = computed(() => this.h().name + (this.shown().real ? '' : ' (illustrative photo)'));

  /** The first photo the API returns for this hotel, with its licence credit. */
  shown = computed<Photo>(() => {
    const blank: Photo = { url: '', real: false };
    if (this.broken()) return blank;
    return this.h().photos?.[0] ?? blank;
  });
}
