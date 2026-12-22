import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Hotel } from './models';
import { HotelPhoto } from './hotel-photo';

@Component({
  selector: 'app-hotel-card',
  imports: [RouterLink, HotelPhoto],
  template: `
  <a class="hcard" [routerLink]="['/hotel', h().id]" [queryParams]="q()">
    <div class="ph">
      <app-hotel-photo [h]="h()" />
      <span class="chip">{{ h().type }}</span>
      @if (h().stars) { <span class="chip stars-chip">{{ h().stars }}★</span> }
    </div>
    <div class="bd">
      <h3 class="hname">{{ h().name }}</h3>
      <p class="loc">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-5.5 7-11a7 7 0 10-14 0c0 5.5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>
        {{ h().area && h().area !== h().city ? h().area + ', ' : '' }}{{ h().city }}
      </p>
      @if (h().roomTypesAvailable !== undefined) {
        @if (h().roomTypesAvailable! > 0) {
          <p class="avail"><span class="dot ok"></span>{{ h().roomTypesAvailable }} room type{{ h().roomTypesAvailable === 1 ? '' : 's' }} available</p>
        } @else {
          <p class="avail"><span class="dot out"></span>Sold out for these dates</p>
        }
      }
      <div class="row">
        @if (h().stars) {
          <span class="stars" [attr.aria-label]="h().stars + ' stars'">{{ '★'.repeat(h().stars!) }}</span>
        } @else {
          <span class="stars none">Unrated</span>
        }
        <span class="price"><small>from</small><b>\${{ h().pricePerNight }}</b><small>/night</small></span>
      </div>
    </div>
  </a>`,
})
export class HotelCard {
  h = input.required<Hotel>();
  params = input<any>({});
  q = computed(() => this.params());
}
