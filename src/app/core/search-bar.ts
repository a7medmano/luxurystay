import { Component, inject, input, effect } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DatePickerModule } from 'primeng/datepicker';
import { addDays, fromIso, stayError, toIso } from './dates';

function iso(d: Date) { return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
export function defaultDates() { const a = new Date(); a.setDate(a.getDate() + 14); const b = new Date(a); b.setDate(b.getDate() + 3); return { checkIn: iso(a), checkOut: iso(b) }; }
export const today = () => iso(new Date());

@Component({
  selector: 'app-search-bar',
  imports: [FormsModule, DatePickerModule],
  template: `
  <form class="search" (ngSubmit)="go()" #f="ngForm" novalidate>
    <label class="f">
      <span>Destination</span>
      <input name="city" [(ngModel)]="city" required placeholder="Where to?" list="cities" autocomplete="off" aria-label="Destination city">
    </label>
    <datalist id="cities">
      <option>Dubai</option><option>Paris</option><option>London</option><option>Cairo</option>
      <option>Istanbul</option><option>New York</option><option>Rome</option><option>Bangkok</option>
    </datalist>

    <label class="f">
      <span>Check in</span>
      <p-datepicker name="ci" [(ngModel)]="ciDate" (onSelect)="onCheckIn()" [minDate]="minDate" dateFormat="d M" inputId="ls-ci" ariaLabel="Check in date" [showIcon]="false" appendTo="body" placeholder="Add date" [required]="true" />
    </label>

    <label class="f">
      <span>Check out</span>
      <p-datepicker name="co" [(ngModel)]="coDate" (onSelect)="coTouched = true" [minDate]="coMin()" dateFormat="d M" inputId="ls-co" ariaLabel="Check out date" [showIcon]="false" appendTo="body" placeholder="Add date" [required]="true" />
    </label>

    <label class="f">
      <span>Guests</span>
      <select name="ad" [(ngModel)]="adults" aria-label="Guests">
        @for (n of [1,2,3,4,5,6]; track n) { <option [ngValue]="n">{{n}} guest{{n>1?'s':''}}</option> }
      </select>
    </label>

    <label class="f">
      <span>Rooms</span>
      <select name="rm" [(ngModel)]="rooms" aria-label="Rooms">
        @for (n of [1,2,3,4]; track n) { <option [ngValue]="n">{{n}} room{{n>1?'s':''}}</option> }
      </select>
    </label>

    <div class="go">
      <button class="btn btn-primary" type="submit" [disabled]="f.invalid">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
        Search
      </button>
    </div>

    @if (error) { <p class="err">{{ error }}</p> }
  </form>`,
})
export class SearchBar {
  private router = inject(Router);
  init = input<{ city?: string; checkIn?: string; checkOut?: string; adults?: number; rooms?: number }>({});
  min = today(); minDate = fromIso(today())!; error = ''; ciDate: Date | null = null; coDate: Date | null = null; coTouched = false;
  city = ''; checkIn = ''; checkOut = ''; adults = 2; rooms = 1;

  private applied = '';
  constructor() {
    effect(() => {
      const i = this.init();
      const key = JSON.stringify(i ?? {});
      if (key === this.applied) return;   // only seed once per distinct starting point
      this.applied = key;
      const d = defaultDates();
      this.city = i.city || ''; this.checkIn = i.checkIn || d.checkIn; this.checkOut = i.checkOut || d.checkOut;
      this.adults = i.adults || 2; this.rooms = i.rooms || 1;
      this.ciDate = fromIso(this.checkIn); this.coDate = fromIso(this.checkOut);
    });
  }

  /** The earliest check-out is the day after check-in. */
  coMin() { return fromIso(addDays(this.ciDate ? toIso(this.ciDate) : today(), 1)); }

  /** Moving check-in past check-out pushes check-out to the next day. */
  onCheckIn() {
    if (this.ciDate && (!this.coDate || this.coDate <= this.ciDate)) this.coDate = fromIso(addDays(toIso(this.ciDate), 1));
  }

  go() {
    if (!this.city.trim()) { this.error = 'Type a city to search.'; return; }
    this.checkIn = this.ciDate ? toIso(this.ciDate) : '';
    this.checkOut = this.coDate ? toIso(this.coDate) : '';
    const e = stayError(this.checkIn, this.checkOut);
    if (e) { this.error = e; return; }
    this.error = '';
    this.router.navigate(['/hotels'], {
      queryParams: { city: this.city.trim(), in: this.checkIn, out: this.checkOut, adults: this.adults, rooms: this.rooms },
    });
  }
}
