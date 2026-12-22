import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Dialog } from '@angular/cdk/dialog';
import { ToastModule } from 'primeng/toast';
import { TagModule } from 'primeng/tag';
import { MessageService } from 'primeng/api';
import { TripCalendar } from '../core/trip-calendar';
import { ConfirmDialog } from '../core/confirm-dialog';
import { daysUntil, formatRange, relativeDays } from '../core/dates';
import { HotelService } from '../core/hotel.service';
import { describeError } from '../core/api';
import { Booking } from '../core/models';

@Component({
  imports: [RouterLink, TripCalendar, ToastModule, TagModule],
  template: `
  <section class="wrap" style="padding-top:28px">
    <p class="kicker">Held for this browser</p>
    <h1 class="h1" style="margin-bottom:8px">My trips</h1>
    <p class="lede small" style="margin-bottom:26px">
      Reservations are held by the LuxuryStay API and tied to this browser. Nothing is sent to the hotels and no payment is taken.
    </p>

    @if (loading()) {
      <div class="sk tall"></div>
    } @else if (err()) {
      <div class="err"><span>{{ err() }}</span><button class="btn btn-sm" type="button" (click)="load()">Try again</button></div>
    } @else if (list().length) {
      <app-trip-calendar [bookings]="list()" (picked)="focus($event)" />
      <div class="trips">
        @for (b of list(); track b.ref) {
          <div class="trip" [id]="'trip-' + b.ref" [class.hl]="hl() === b.ref">
            <div>
              <p class="tname">{{ b.hotelName }} <span class="chip2">{{ b.ref }}</span></p>
              <p class="tmeta">{{ b.room }} · {{ range(b.checkIn, b.checkOut) }} · {{ b.nights }} night{{ b.nights > 1 ? 's' : '' }}</p>
              <p class="tmeta"><p-tag [value]="when(b.checkIn, b.checkOut)" [severity]="daysUntil(b.checkIn) < 0 ? 'secondary' : 'info'" /></p>
              <p class="tmeta">{{ b.adults }} guest{{ b.adults > 1 ? 's' : '' }}, {{ b.rooms }} room{{ b.rooms > 1 ? 's' : '' }} · {{ b.city }} · {{ b.guest }}</p>
            </div>
            <div class="tfoot">
              <span class="ttotal">Total (est.) <b>\${{ b.total }}</b></span>
              <button class="btn btn-sm" type="button" (click)="cancel(b)">Cancel</button>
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
    <p-toast position="bottom-right" />
  </section>`,
})
export class Trips {
  private svc = inject(HotelService);
  private dialog = inject(Dialog);
  private toast = inject(MessageService);
  list = signal<Booking[]>([]);
  loading = signal(true);
  err = signal('');
  hl = signal('');
  daysUntil = daysUntil;
  range = formatRange;

  ngOnInit() { this.load(); }

  load() {
    this.loading.set(true);
    this.err.set('');
    this.svc.bookings().subscribe({
      next: rows => { this.list.set(rows); this.loading.set(false); },
      error: e => { this.err.set(describeError(e)); this.loading.set(false); },
    });
  }

  /** "Starts in 14 days", "In progress", "Past". */
  when(ci: string, co: string) {
    const a = daysUntil(ci), b = daysUntil(co);
    if (b <= 0) return 'Past stay';
    return a > 0 ? `Starts ${relativeDays(a)}` : 'In progress';
  }

  focus(ref: string) {
    this.hl.set(ref);
    document.getElementById('trip-' + ref)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => this.hl.set(''), 2200);
  }

  cancel(b: Booking) {
    this.dialog.open<boolean>(ConfirmDialog, {
      data: { title: 'Cancel this reservation?', text: `${b.hotelName}, ${formatRange(b.checkIn, b.checkOut)}. The rooms are released back to the hotel; nothing is charged or refunded because nothing was paid.`, ok: 'Cancel reservation' },
      panelClass: 'dlg-panel', backdropClass: 'dlg-backdrop',
    }).closed.subscribe(yes => {
      if (!yes) return;
      this.svc.cancelBooking(b.ref).subscribe({
        next: () => {
          this.load();
          this.toast.add({ severity: 'success', summary: 'Reservation cancelled', detail: b.hotelName, life: 3500 });
        },
        error: e => this.toast.add({ severity: 'error', summary: 'Could not cancel', detail: describeError(e), life: 5000 }),
      });
    });
  }
}
