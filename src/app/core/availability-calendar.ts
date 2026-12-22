import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, map, of, switchMap } from 'rxjs';
import { HotelService } from './hotel.service';
import { addDays, fromIso, toIso } from './dates';
import { HotelAvailability } from './models';

type Status = 'ok' | 'few' | 'out' | 'none' | 'blank' | 'past';

interface DayCell {
  iso: string;
  day: number;
  rooms: number;
  types: number;
  status: Status;
  label: string;
}

/** Nights per request: the API accepts at most 30 in one availability call. */
const CHUNK = 30;

/**
 * Month grid of live availability for one hotel, read from the API night by night.
 * Each day shows how many rooms are still free across all room types.
 */
@Component({
  selector: 'app-availability-calendar',
  template: `
    <div class="cal">
      <div class="cal-head">
        <button class="cal-nav" type="button" (click)="shift(-1)" [disabled]="!canBack()" aria-label="Previous month">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>
        </button>
        <b>{{ monthLabel() }}</b>
        <button class="cal-nav" type="button" (click)="shift(1)" [disabled]="!canForward()" aria-label="Next month">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
        </button>
      </div>
      <div class="cal-dow" aria-hidden="true">
        @for (d of dows; track d) { <span>{{ d }}</span> }
      </div>
      <div class="cal-grid">
        @for (c of cells(); track $index) {
          @if (c.status === 'blank') {
            <div class="cal-day blank"></div>
          } @else if (c.status === 'past') {
            <div class="cal-day past"><b>{{ c.day }}</b><small>past</small></div>
          } @else {
            <div class="cal-day" [class.few]="c.status === 'few'" [class.out]="c.status === 'out'" [class.none]="c.status === 'none'"
                 [attr.aria-label]="c.label" [attr.title]="c.label">
              <b>{{ c.day }}</b>
              @if (c.status === 'out') { <small>full</small> }
              @else if (c.status === 'none') { <small>—</small> }
              @else { <small>{{ c.rooms }} left</small> }
            </div>
          }
        }
      </div>
      <p class="cal-key">
        <span class="dot ok"></span> available
        <span class="dot few"></span> few left
        <span class="dot out"></span> fully booked
      </p>
    </div>
  `,
})
export class AvailabilityCalendar {
  private svc = inject(HotelService);

  hotelId = input.required<string>();

  dows = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  private today = toIso(new Date());
  cursor = signal(this.monthStart(this.today));

  monthLabel = computed(() => {
    const d = fromIso(this.cursor())!;
    return d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  });

  canBack = computed(() => this.cursor() > this.monthStart(this.today));
  canForward = computed(() => this.cursor() < this.monthStart(addDays(this.today, 330)));

  cells = toSignal(
    toObservable(computed(() => [this.hotelId(), this.cursor()] as const)).pipe(
      switchMap(([id, start]) => this.load(id, start).pipe(catchError(() => of(this.blankMonth(start))))),
    ),
    { initialValue: [] as DayCell[] },
  );

  shift(by: number) {
    const d = fromIso(this.cursor())!;
    this.cursor.set(this.monthStart(toIso(new Date(d.getFullYear(), d.getMonth() + by, 1))));
  }

  private monthStart(iso: string) {
    const d = fromIso(iso)!;
    return toIso(new Date(d.getFullYear(), d.getMonth(), 1));
  }

  /** Availability for one calendar month, in chunks the API accepts, merged per night. */
  private load(id: string, start: string) {
    const end = this.nextMonth(start);
    const windows: { checkIn: string; checkOut: string }[] = [];
    // The API rejects a check-in in the past, so ask from today onwards.
    const first = start < this.today ? this.today : start;
    for (let at = first; at < end;) {
      const stop = addDays(at, CHUNK) < end ? addDays(at, CHUNK) : end;
      windows.push({ checkIn: at, checkOut: stop });
      at = stop;
    }
    return forkJoin(windows.map(w => this.svc.availability(id, w).pipe(catchError(() => of(null as HotelAvailability | null)))))
      .pipe(map(list => this.build(start, end, list.filter((x): x is HotelAvailability => !!x))));
  }

  private nextMonth(start: string) {
    const d = fromIso(start)!;
    return toIso(new Date(d.getFullYear(), d.getMonth() + 1, 1));
  }

  private build(start: string, end: string, list: HotelAvailability[]): DayCell[] {
    const perDay = new Map<string, { rooms: number; types: number }>();
    for (const data of list) {
      for (const room of data.roomTypes) {
        for (const night of room.nights) {
          const slot = perDay.get(night.date) ?? { rooms: 0, types: 0 };
          slot.rooms += night.roomsAvailable;
          if (night.roomsAvailable > 0) slot.types += 1;
          perDay.set(night.date, slot);
        }
      }
    }

    const cells: DayCell[] = [];
    const first = fromIso(start)!;
    const lead = (first.getDay() + 6) % 7; // Monday-first grid
    for (let i = 0; i < lead; i++) cells.push({ iso: '', day: 0, rooms: 0, types: 0, status: 'blank', label: '' });

    for (let at = start; at < end; at = addDays(at, 1)) {
      const slot = perDay.get(at);
      const d = fromIso(at)!;
      const status: Status = at < this.today ? 'past'
        : !slot ? 'none' : slot.types === 0 ? 'out' : slot.rooms <= 3 || slot.types <= 1 ? 'few' : 'ok';
      const label = at < this.today ? `${at}: past`
        : !slot ? `${at}: no inventory listed`
        : slot.types === 0 ? `${at}: fully booked`
        : `${at}: ${slot.rooms} room${slot.rooms === 1 ? '' : 's'} left in ${slot.types} room type${slot.types === 1 ? '' : 's'}`;
      cells.push({ iso: at, day: d.getDate(), rooms: slot?.rooms ?? 0, types: slot?.types ?? 0, status, label });
    }
    return cells;
  }

  private blankMonth(start: string) {
    return this.build(start, this.nextMonth(start), []);
  }
}
