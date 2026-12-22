import { Component, computed, input, signal } from '@angular/core';
import { Hotel, Photo } from './models';

@Component({
  selector: 'app-hotel-photo',
  template: `
    @if (shown().url) {
      <img [src]="shown().url" [alt]="alt()" loading="lazy" decoding="async" (error)="broken.set(true)"
           class="block h-full w-full object-cover animate-[fadein_.45s_ease_both]">
    }
    @if (credit() && shown().credit) {
      <a [href]="shown().page" target="_blank" rel="noopener" (click)="$event.stopPropagation()" [title]="shown().credit!"
         class="absolute bottom-[7px] right-2 z-[2] max-w-[calc(100%_-_16px)] overflow-hidden text-ellipsis whitespace-nowrap rounded-pill border border-solid border-[rgba(255,255,255,.12)] bg-[rgba(5,5,9,.62)] px-2 py-[3px] text-[9.5px] font-semibold leading-[1.3] tracking-[.01em] text-[#e9e9f0] backdrop-blur-[6px] transition-[background,border-color] duration-200 hover:border-[rgba(139,92,246,.6)] hover:bg-[rgba(5,5,9,.9)]">{{ shown().real ? 'Photo' : 'Illustrative photo' }}: {{ shown().credit }}</a>
    }`,
  host: { class: 'relative block h-full w-full overflow-hidden bg-[#14141a]' },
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
