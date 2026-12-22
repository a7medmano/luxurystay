import { Component, inject, signal, computed } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal, toObservable } from '@angular/core/rxjs-interop';
import { switchMap, of, catchError, map } from 'rxjs';
import { HotelService } from '../core/hotel.service';
import { lookaheadWindow, roomStays } from '../core/availability';
import { Hotel, RoomOffer } from '../core/models';
import { HotelPhoto } from '../core/hotel-photo';
import { HotelMap } from '../core/hotel-map';
import { AvailabilityCalendar } from '../core/availability-calendar';
import { addDays, formatDay, formatRange, offsetLabel, timeInZone, toIso } from '../core/dates';

@Component({
  imports: [RouterLink, HotelPhoto, HotelMap, AvailabilityCalendar],
  template: `
  <div class="wrap detail">
    <a class="back" routerLink="/hotels" [queryParams]="back()">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>
      Back to {{ back().city }} hotels
    </a>

    @if (err()) {
      <div class="err"><span>{{ err() }}</span><a class="btn btn-sm" routerLink="/hotels" [queryParams]="back()">Back to results</a></div>
    } @else if (!hotel()) {
      <div class="sk tall"></div>
    } @else {
      @let h = hotel()!;

      <div class="dhero">
        <app-hotel-photo [h]="h" />
        <div class="shade"></div>
        <div class="dchips">
          <span class="pill">{{ h.type }}</span>
          @if (h.stars) { <span class="pill">{{ h.stars }} stars</span> }
          @if (h.rooms) { <span class="pill">{{ h.rooms }} rooms</span> }
        </div>
      </div>

      <div class="dhead">
        <p class="kicker">{{ h.city }}@if (h.country) { · {{ h.country }} }</p>
        <h1 class="h1">{{ h.name }}</h1>
        @if (address()) {
          <p class="addr">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-5.5 7-11a7 7 0 10-14 0c0 5.5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>
            {{ address() }}
          </p>
        }
      </div>

      <div class="dgrid">
        <div class="dmain">
          @if (h.description) {
            <div class="block">
              <h2>About this hotel</h2>
              <p>{{ h.description }}</p>
              @if (h.descriptionUrl) {
                <p class="small" style="margin-top:8px"><a class="accent" [href]="h.descriptionUrl" target="_blank" rel="noopener">Read more on Wikipedia</a></p>
              }
            </div>
          }

          <div class="block">
            <h2>Good to know</h2>
            <ul class="facts">
              @if (h.website) {
                <li><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.5 2.5 14.5 0 17M12 3.5c-2.5 2.5-2.5 14.5 0 17"/></svg>
                  <span class="k">Website</span>
                  <a [href]="url(h.website)" target="_blank" rel="noopener">{{ h.website.replace('https://', '').replace('http://', '').split('/')[0] }}</a>
                </li>
              }
              @if (h.phone) {
                <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h3l1.5 4-2 1.5a11 11 0 005 5l1.5-2 4 1.5v3a2 2 0 01-2.2 2A16.5 16.5 0 014 6a2 2 0 012-2.5z"/></svg>
                  <span class="k">Phone</span>{{ h.phone }}
                </li>
              }
              @if (h.email) {
                <li><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="3"/><path d="M4 7l8 6 8-6"/></svg>
                  <span class="k">Email</span><a [href]="'mailto:' + h.email">{{ h.email }}</a>
                </li>
              }
              @if (h.checkin) { <li><span class="k">Check-in</span>{{ h.checkin }}</li> }
              @if (h.checkout) { <li><span class="k">Check-out</span>{{ h.checkout }}</li> }
              @if (h.tz) { <li><span class="k">Local time</span>{{ localTime() }} · {{ offset() }} · {{ h.tz }}</li> }
              @for (f of amenities(); track f) {
                <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.5l5 5 10-11"/></svg><span class="k">Amenity</span>{{ f }}</li>
              }
              @if (!h.website && !h.phone && !h.email && !amenities().length) {
                <li><span class="k">Note</span>OpenStreetMap has no extra details listed for this property.</li>
              }
            </ul>
          </div>

          <div class="block" id="rooms">
            <h2>Rooms &amp; rates</h2>
            <p class="mut small" style="margin-bottom:14px">
              @if (stay()) { {{ stay() }} · }{{ nights() }} night{{ nights() > 1 ? 's' : '' }} · {{ adults() }} guest{{ adults() > 1 ? 's' : '' }} · {{ rooms() }} room{{ rooms() > 1 ? 's' : '' }}.
              Rooms left and nightly rates are the LuxuryStay API's live inventory for these dates.
            </p>
            <div class="rooms">
              @for (r of rooms_(); track r.id) {
                <div class="room">
                  <div>
                    <h3>{{ r.name }}</h3>
                    <p class="rsub">{{ r.beds }} · {{ r.size }} m² · sleeps {{ r.sleeps }}</p>
                    @if (nightsFor(r.id).length > 1) {
                      <p class="rsub" style="margin-top:6px">
                        Per night:
                        @for (n of nightsFor(r.id); track n.date; let last = $last) {
                          {{ day(n.date) }} · {{ n.left }} left{{ last ? '' : ' — ' }}
                        }
                      </p>
                    }
                    <div class="perks">
                      @for (p of r.perks; track p) { <span class="chip2" [class.ok]="r.refundable">{{ p }}</span> }
                      @if (stays().get(r.id); as st) {
                        @if (st.left > 0) {
                          <span class="chip2 ok">{{ st.left }} room{{ st.left > 1 ? 's' : '' }} left</span>
                        } @else if (st.left === 0) {
                          <span class="chip2 out">
                            Sold out{{ st.soldUntil ? ' until ' + day(st.soldUntil) : '' }}{{ st.freeFrom ? ' · free from ' + day(st.freeFrom) : ' for these dates' }}
                          </span>
                        }
                      }
                    </div>
                  </div>
                  <div class="rp">
                    <div class="amt"><b>\${{ r.nightly }}</b><small> /night</small><div class="tot">\${{ r.nightly * nights() * rooms() }} total</div></div>
                    @if (soldOut(r.id)) {
                      <span class="btn btn-sm sold-out" aria-disabled="true">Sold out</span>
                    } @else {
                      <a class="btn btn-primary btn-sm" routerLink="/book/{{ h.id }}" [queryParams]="bq(r.id)">Reserve</a>
                    }
                  </div>
                </div>
              }
            </div>
          </div>
          <div class="block">
            <h2>Availability calendar</h2>
            <p class="mut small" style="margin-bottom:14px">Rooms still free on each night, live from the API. Pick dates above to book.</p>
            <app-availability-calendar [hotelId]="h.id" />
          </div>
        </div>

        <aside class="dside">
          <div class="side-card">
            <h3>From</h3>
            <div class="from"><b>\${{ h.pricePerNight }}</b><small>/night · est.</small></div>
            <a class="btn btn-primary btn-block" href="#rooms" (click)="jumpRooms($event)">Choose a room</a>
            <p class="small mut" style="margin-top:10px;font-size:12px">Rates come from the LuxuryStay API. Nothing is charged.</p>
          </div>
          <div class="side-card">
            <h3>Location</h3>
            <app-hotel-map [lat]="h.lat" [lon]="h.lon" [name]="h.name" />
            <a class="map-link" [href]="'https://www.openstreetmap.org/?mlat=' + h.lat + '&mlon=' + h.lon + '#map=16/' + h.lat + '/' + h.lon" target="_blank" rel="noopener">
              Open larger map
              <svg viewBox="0 0 24 24" style="width:13px;height:13px;fill:none;stroke:currentColor;stroke-width:2"><path d="M7 17L17 7M9 7h8v8"/></svg>
            </a>
          </div>
        </aside>
      </div>
    }
  </div>`,
})
export class Detail {
  private route = inject(ActivatedRoute);
  private svc = inject(HotelService);

  id = toSignal(this.route.paramMap.pipe(map(p => p.get('id')!)), { requireSync: true });
  q = toSignal(this.route.queryParamMap, { requireSync: true });
  err = signal('');
  private stayQuery = computed(() => {
    const a = this.q().get('in'), b = this.q().get('out');
    return a && b ? { checkIn: a, checkOut: b, rooms: this.rooms() } : { rooms: this.rooms() };
  });
  hotel = toSignal(
    toObservable(this.id).pipe(switchMap(id => this.svc.get(id, this.stayQuery()).pipe(catchError(() => {
      this.err.set('Could not load this hotel. It may not be listed any more.');
      return of(null as Hotel | null);
    })))),
    { initialValue: null as Hotel | null },
  );
  /** Room types with the rate the API quotes for this stay, limited to what the party fits in. */
  rooms_ = toSignal(
    toObservable(this.hotel).pipe(switchMap(h => h
      ? this.svc.rooms(h.id, this.stayQuery()).pipe(
          map(list => list.filter(r => r.sleeps * this.rooms() >= this.adults())),
          catchError(() => of([] as RoomOffer[])))
      : of([] as RoomOffer[]))),
    { initialValue: [] as RoomOffer[] },
  );

  /** First night of the stay, or tonight when the page was opened without dates. */
  ci = computed(() => this.q().get('in') || toIso(new Date()));
  co = computed(() => this.q().get('out') || addDays(this.ci(), 1));
  /** Live inventory for the stay plus the next 30 nights, so a sold-out room can say when it frees up. */
  availability = toSignal(
    toObservable(this.ci).pipe(switchMap(ci => this.svc.availability(this.id(), lookaheadWindow(ci)).pipe(catchError(() => of(null))))),
    { initialValue: null },
  );
  stays = computed(() => roomStays(this.availability(), this.ci(), this.co()));
  day = formatDay;
  soldOut(id: string) { return this.stays().get(id)?.left === 0; }
  /** Rooms left on each night of the chosen stay, so every date is visible. */
  nightsFor(id: string) {
    const room = this.availability()?.roomTypes.find(r => r.roomTypeId === id);
    if (!room) return [];
    const ci = this.ci(), co = this.co();
    return room.nights.filter(n => n.date >= ci && n.date < co).map(n => ({ date: n.date, left: n.roomsAvailable }));
  }

  adults = computed(() => +(this.q().get('adults') || 2));
  rooms = computed(() => +(this.q().get('rooms') || 1));
  nights = computed(() => { const a = this.q().get('in'), b = this.q().get('out'); return a && b ? Math.max(1, this.svc.nights(a, b)) : 1; });
  back = computed(() => ({ city: this.q().get('city') || this.hotel()?.city || 'Dubai', in: this.q().get('in'), out: this.q().get('out'), adults: this.adults(), rooms: this.rooms() }));
  amenities = computed(() => {
    const h = this.hotel();
    return h ? [h.wifi && 'Wi-Fi', h.pool && 'Pool', h.parking && 'Parking', h.breakfast && 'Breakfast', h.ac && 'Air conditioning'].filter(Boolean) as string[] : [];
  });
  address = computed(() => {
    const h = this.hotel();
    if (!h) return '';
    return [h.address, h.area, h.city, h.country].filter((x, i, a) => x && a.indexOf(x) === i).join(', ');
  });
  
  localTime = computed(() => timeInZone(this.hotel()?.tz));
  offset = computed(() => offsetLabel(this.hotel()?.tz));
  stay = computed(() => { const a = this.q().get('in'), b = this.q().get('out'); return a && b ? formatRange(a, b) : ''; });

  url(u: string) { return /^https?:/.test(u) ? u : 'https://' + u; }
  bq(room: string) { return { room, city: this.q().get('city'), in: this.q().get('in'), out: this.q().get('out'), adults: this.adults(), rooms: this.rooms() }; }
  jumpRooms(e: Event) { e.preventDefault(); document.getElementById('rooms')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
}
