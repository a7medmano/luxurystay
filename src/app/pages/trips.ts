import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HotelService } from '../core/hotel.service';

@Component({
  imports: [RouterLink],
  template: `
  <section class="wrap" style="padding-top:28px">
    <p class="kicker">Saved on this device</p>
    <h1 class="h1" style="margin-bottom:8px">My trips</h1>
    <p class="lede small" style="margin-bottom:26px">
      Reservations are kept in this browser only. Nothing is sent to the hotels and no payment is taken.
    </p>

    @if (list().length) {
      <div class="trips">
        @for (b of list(); track b.ref) {
          <div class="trip">
            <div>
              <p class="tname">{{ b.hotelName }} <span class="chip2">{{ b.ref }}</span></p>
              <p class="tmeta">{{ b.room }} · {{ b.checkIn }} → {{ b.checkOut }} · {{ b.nights }} night{{ b.nights > 1 ? 's' : '' }}</p>
              <p class="tmeta">{{ b.adults }} guest{{ b.adults > 1 ? 's' : '' }}, {{ b.rooms }} room{{ b.rooms > 1 ? 's' : '' }} · {{ b.city }} · {{ b.guest }}</p>
            </div>
            <div class="tfoot">
              <span class="ttotal">Total (est.) <b>\${{ b.total }}</b></span>
              <button class="btn btn-sm" type="button" (click)="cancel(b.ref)">Cancel</button>
            </div>
          </div>
        }
      </div>
    } @else {
      <div class="empty">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16v12H4zM8 8V5h8v3"/><path d="M4 13h16"/></svg>
        <b>No trips yet</b>
        <p>Search a city and reserve a room; it will show up here.</p>
        <a class="btn btn-primary btn-sm" routerLink="/hotels" [queryParams]="{city:'Dubai'}">Find a hotel</a>
      </div>
    }
  </section>`,
})
export class Trips {
  private svc = inject(HotelService);
  list = signal(this.svc.bookings());

  cancel(ref: string) {
    this.svc.cancelBooking(ref);
    this.list.set(this.svc.bookings());
  }
}
