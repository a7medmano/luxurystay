import { Component, inject, signal, computed, effect } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { toSignal, toObservable } from '@angular/core/rxjs-interop';
import { switchMap, tap, catchError, of } from 'rxjs';
import { HotelService } from '../core/hotel.service';
import { Hotel } from '../core/models';
import { SearchBar } from '../core/search-bar';
import { HotelCard } from '../core/hotel-card';
import { LiveAnnouncer } from '@angular/cdk/a11y';
import { formatRange } from '../core/dates';

@Component({
  imports: [SearchBar, HotelCard, FormsModule, RouterLink],
  template: `
  <section class="wrap res-head">
    <a class="back" routerLink="/">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>
      Home
    </a>
    <p class="kicker">Search results</p>
    <h1 class="h1">{{ city() }}</h1>
    <div class="res-meta">
      @if (datesLabel()) { <span class="pill">
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3.5v3M16 3.5v3M3.5 10h17"/></svg>
        {{ datesLabel() }}
      </span> }
      <span class="pill">{{ adults() }} guest{{ adults() > 1 ? 's' : '' }}</span>
      <span class="pill">{{ rooms() }} room{{ rooms() > 1 ? 's' : '' }}</span>
      <span class="pill">{{ nights() }} night{{ nights() > 1 ? 's' : '' }}</span>
    </div>
    <div class="search-card"><app-search-bar [init]="init()" /></div>
  </section>

  <section class="wrap res">
    <aside class="filters" [class.open]="fopen()">
      <button class="filters-toggle" type="button" (click)="fopen.set(!fopen())" [attr.aria-expanded]="fopen()">
        <span>Filters @if (activeCount()) { <span class="pill" style="padding:2px 8px;margin-left:6px">{{ activeCount() }}</span> }</span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
      </button>

      <div class="fbody">
        <div class="fgroup">
          <label for="fq">Hotel name</label>
          <input id="fq" class="finput" [ngModel]="q()" (ngModelChange)="q.set($event)" placeholder="Search by name">
        </div>

        <div class="fgroup">
          <div class="range-head"><span class="flabel" style="margin:0">Max price / night</span><b>\${{ maxPrice() }}</b></div>
          <input type="range" min="30" max="500" step="10" [ngModel]="maxPrice()" (ngModelChange)="maxPrice.set(+$event)" aria-label="Maximum price per night">
        </div>

        <div class="fgroup">
          <label for="fs">Minimum stars</label>
          <select id="fs" class="fselect" [ngModel]="minStars()" (ngModelChange)="minStars.set(+$event)">
            <option [ngValue]="0">Any rating</option>
            <option [ngValue]="3">3 stars and up</option>
            <option [ngValue]="4">4 stars and up</option>
            <option [ngValue]="5">5 stars only</option>
          </select>
        </div>

        <div class="fgroup">
          <span class="flabel">Property type</span>
          @for (t of types(); track t) {
            <label class="chk"><input type="checkbox" [checked]="sel().has(t)" (change)="toggle(t)"> {{ t }}</label>
          } @empty {
            <p class="small mut">Loading types…</p>
          }
        </div>

        <div class="fgroup">
          <label class="chk"><input type="checkbox" [ngModel]="onlyRated()" (ngModelChange)="onlyRated.set($event)"> Rated properties only</label>
        </div>

        <button class="btn btn-sm btn-block" type="button" (click)="reset()">Clear filters</button>
      </div>
    </aside>

    <div class="list">
      <div class="list-h">
        <p class="count">
          @if (loading()) { Searching… }
          @else { <b>{{ shown().length }}</b> of {{ all().length }} propert{{ all().length === 1 ? 'y' : 'ies' }} }
        </p>
        <label class="sort">
          Sort
          <select [ngModel]="sort()" (ngModelChange)="sort.set($event)" aria-label="Sort hotels">
            <option value="rec">Recommended</option>
            <option value="pa">Price: low to high</option>
            <option value="pd">Price: high to low</option>
            <option value="st">Stars</option>
            <option value="nm">Name</option>
          </select>
        </label>
      </div>

      @if (err()) {
        <div class="err" style="margin-bottom:14px"><span>{{ err() }}</span><button class="btn btn-sm" type="button" (click)="retry()">Try again</button></div>
      }

      @if (loading()) {
        <div class="cards">@for (i of [1,2,3,4,5,6]; track i) { <div class="sk card"></div> }</div>
      } @else if (!all().length && !err()) {
        <div class="empty">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
          <b>No hotels found for “{{ city() }}”</b>
          <p>Try a nearby larger city, or check the spelling.</p>
          <a class="btn btn-primary btn-sm" routerLink="/">Back to home</a>
        </div>
      } @else if (!shown().length) {
        <div class="empty">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>
          <b>No hotels match these filters</b>
          <p>Raise the price cap or clear the property types.</p>
          <button class="btn btn-sm" type="button" (click)="reset()">Clear filters</button>
        </div>
      } @else {
        <div class="cards">@for (h of shown(); track h.id) { <app-hotel-card [h]="h" [params]="params()" /> }</div>
      }

      <p class="note">
        Rates are illustrative estimates for {{ nights() }} night{{ nights() > 1 ? 's' : '' }}; the free hotel data source has no live availability or pricing.
        Property details come from OpenStreetMap.
      </p>
    </div>
  </section>`,
})
export class Results {
  private route = inject(ActivatedRoute);
  private svc = inject(HotelService);

  p = toSignal(this.route.queryParamMap, { requireSync: true });
  city = computed(() => this.p().get('city') || 'Dubai');
  adults = computed(() => +(this.p().get('adults') || 2));
  rooms = computed(() => +(this.p().get('rooms') || 1));
  params = computed(() => ({ city: this.city(), in: this.p().get('in'), out: this.p().get('out'), adults: this.adults(), rooms: this.rooms() }));
  init = computed(() => ({ city: this.city(), checkIn: this.p().get('in') || undefined, checkOut: this.p().get('out') || undefined, adults: this.adults(), rooms: this.rooms() }));
  nights = computed(() => { const a = this.p().get('in'), b = this.p().get('out'); return a && b ? Math.max(1, this.svc.nights(a, b)) : 1; });
  datesLabel = computed(() => {
    const a = this.p().get('in'), b = this.p().get('out');
    if (!a || !b) return '';
    return formatRange(a, b);
  });

  private live = inject(LiveAnnouncer);
  constructor() {
    // Screen readers hear how many hotels match after each filter change.
    effect(() => { if (!this.loading() && !this.err()) this.live.announce(`${this.shown().length} hotel${this.shown().length === 1 ? '' : 's'} found in ${this.city()}`, 'polite'); });
  }

  loading = signal(true);
  err = signal('');
  reload = signal(0);

  q = signal(''); maxPrice = signal(500); minStars = signal(0); sel = signal(new Set<string>());
  onlyRated = signal(false); sort = signal('rec'); fopen = signal(false);

  private req = computed(() => ({
    city: this.city(), checkIn: this.p().get('in') || undefined, checkOut: this.p().get('out') || undefined,
    adults: this.adults(), rooms: this.rooms(), n: this.reload(),
  }));
  all = toSignal(
    toObservable(this.req).pipe(
      tap(() => { this.loading.set(true); this.err.set(''); }),
      switchMap(({ city, checkIn, checkOut, adults, rooms }) => this.svc.search(city, { checkIn, checkOut, adults, rooms }).pipe(catchError(() => {
        this.err.set('The hotel service did not respond. Please try again.');
        return of([] as Hotel[]);
      }))),
      tap(() => this.loading.set(false)),
    ),
    { initialValue: [] as Hotel[] },
  );

  types = computed(() => [...new Set(this.all().map(h => h.type))].sort());
  activeCount = computed(() =>
    (this.q() ? 1 : 0) + (this.maxPrice() < 500 ? 1 : 0) + (this.minStars() > 0 ? 1 : 0) + this.sel().size + (this.onlyRated() ? 1 : 0));

  shown = computed(() => {
    const q = this.q().toLowerCase().trim(), s = this.sel();
    let r = this.all().filter(h =>
      h.name.toLowerCase().includes(q) &&
      h.pricePerNight <= this.maxPrice() &&
      (h.stars ?? 0) >= this.minStars() &&
      (!s.size || s.has(h.type)) &&
      (!this.onlyRated() || h.stars));
    const so = this.sort();
    if (so === 'pa') r = [...r].sort((a, b) => a.pricePerNight - b.pricePerNight);
    else if (so === 'pd') r = [...r].sort((a, b) => b.pricePerNight - a.pricePerNight);
    else if (so === 'st') r = [...r].sort((a, b) => (b.stars ?? 0) - (a.stars ?? 0));
    else if (so === 'nm') r = [...r].sort((a, b) => a.name.localeCompare(b.name));
    else r = [...r].sort((a, b) => ((b.stars ?? 0) + (b.website ? 1 : 0)) - ((a.stars ?? 0) + (a.website ? 1 : 0)));
    return r;
  });

  toggle(t: string) { const s = new Set(this.sel()); s.has(t) ? s.delete(t) : s.add(t); this.sel.set(s); }
  reset() { this.q.set(''); this.maxPrice.set(500); this.minStars.set(0); this.sel.set(new Set()); this.onlyRated.set(false); }
  retry() { this.svc.clear(this.city()); this.reload.update(n => n + 1); }
}
