import { Component, inject, input, effect } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

function iso(d: Date) { return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
export function defaultDates() { const a = new Date(); a.setDate(a.getDate() + 14); const b = new Date(a); b.setDate(b.getDate() + 3); return { checkIn: iso(a), checkOut: iso(b) }; }
export const today = () => iso(new Date());

@Component({
  selector: 'app-search-bar',
  imports: [FormsModule],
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
      <input type="date" name="ci" [(ngModel)]="checkIn" [min]="min" required aria-label="Check in date">
    </label>

    <label class="f">
      <span>Check out</span>
      <input type="date" name="co" [(ngModel)]="checkOut" [min]="checkIn" required aria-label="Check out date">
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
  min = today(); error = '';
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
    });
  }

  go() {
    if (!this.city.trim()) { this.error = 'Type a city to search.'; return; }
    if (this.checkOut <= this.checkIn) { this.error = 'Check-out must be after check-in.'; return; }
    this.error = '';
    this.router.navigate(['/hotels'], {
      queryParams: { city: this.city.trim(), in: this.checkIn, out: this.checkOut, adults: this.adults, rooms: this.rooms },
    });
  }
}
