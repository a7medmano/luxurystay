import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterNextRender, effect, input, output, viewChild } from '@angular/core';
import { Calendar } from '@fullcalendar/core';
import dayGridPlugin from '@fullcalendar/daygrid';
import { Booking } from './models';

/** Month calendar of saved reservations, built with FullCalendar. Stay dates are all-day events; check-out is exclusive. */
@Component({
  selector: 'app-trip-calendar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div #host role="region" aria-label="Calendar of your reservations"
     class="mb-[26px] rounded-lg2 border border-solid border-line bg-card p-4 [--fc-border-color:var(--line2)] [--fc-page-bg-color:transparent] [--fc-neutral-bg-color:#111116] [--fc-today-bg-color:rgba(139,92,246,.12)] [--fc-event-bg-color:var(--acc-d)] [--fc-event-border-color:var(--acc-d)] [--fc-button-bg-color:#17171f] [--fc-button-border-color:var(--line)] [--fc-button-hover-bg-color:#20202b] [--fc-button-hover-border-color:var(--line)] [--fc-button-active-bg-color:var(--acc-d)] [--fc-button-active-border-color:var(--acc-d)]"></div>`,
})
export class TripCalendar implements OnDestroy {
  bookings = input.required<Booking[]>();
  picked = output<string>();
  host = viewChild.required<ElementRef<HTMLDivElement>>('host');
  private cal?: Calendar;

  constructor() {
    afterNextRender(() => {
      this.cal = new Calendar(this.host().nativeElement, {
        plugins: [dayGridPlugin],
        initialView: 'dayGridMonth',
        firstDay: 1,
        height: 'auto',
        fixedWeekCount: false,
        headerToolbar: { left: 'prev,next today', center: 'title', right: '' },
        eventClick: e => { e.jsEvent.preventDefault(); this.picked.emit(e.event.extendedProps['ref']); },
        eventDidMount: i => i.el.setAttribute('aria-label', `${i.event.title}, ${i.event.extendedProps['ref']}`),
      });
      this.cal.render();
      this.sync();
    });
    effect(() => { this.bookings(); this.sync(); });
  }

  private sync() {
    const c = this.cal; if (!c) return;
    c.removeAllEvents();
    const list = this.bookings();
    c.addEventSource(list.map(b => ({ id: b.ref, title: b.hotelName, start: b.checkIn, end: b.checkOut, allDay: true, extendedProps: { ref: b.ref } })));
    if (list.length) c.gotoDate(list.reduce((a, b) => (a < b.checkIn ? a : b.checkIn), list[0].checkIn));
  }

  ngOnDestroy() { this.cal?.destroy(); }
}
