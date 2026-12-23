import { Component, inject, signal, computed } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, of, switchMap } from 'rxjs';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HotelService } from '../core/hotel.service';
import { Hotel, Booking as B, RoomOffer, RoomType } from '../core/models';
import { describeError } from '../core/api';
import { defaultDates } from '../core/search-bar';
import { formatDay, stayError } from '../core/dates';
import { lookaheadWindow, roomStays } from '../core/availability';

const FALLBACK_ROOM: RoomType = {
  id: 'std', name: 'Standard Room', beds: '1 queen bed', size: 24, sleeps: 2, mult: 1, perks: [], refundable: true,
};

@Component({
  imports: [ReactiveFormsModule, RouterLink],
  template: `
  <div class="wrap book">
    <a class="back" routerLink="/hotel/{{ hotelId() }}" [queryParams]="backQ()">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>
      Back to the hotel
    </a>

    <ol class="steps" aria-label="Booking steps">
      @for (s of labels; track s; let i = $index) {
        <li [class.on]="step() === i + 1" [class.done]="step() > i + 1">
          <span class="n">{{ step() > i + 1 ? '✓' : i + 1 }}</span>{{ s }}
        </li>
      }
    </ol>

    @if (err()) { <div class="err">{{ err() }}</div> }

    @if (!hotel()) {
      @if (!err()) { <div class="sk tall"></div> }
    } @else {
      <div class="bgrid">
        <div class="bmain">
          @if (step() === 1) {
            <h2>Review your stay</h2>
            <div class="panel">
              <p><b>{{ hotel()!.name }}</b><br><span class="mut small">{{ hotel()!.area && hotel()!.area !== hotel()!.city ? hotel()!.area + ', ' : '' }}{{ hotel()!.city }}</span></p>
              <label for="room">Room
                <select id="room" (change)="roomId.set($any($event.target).value)">
                  @for (r of rt(); track r.id) { <option [value]="r.id" [selected]="r.id === roomId()">{{ r.name }} · \${{ nightly(r.id) }}/night</option> }
                </select>
              </label>
              <div class="two">
                <label for="ci">Check in<input id="ci" type="date" [value]="ci()" [min]="min" (change)="ci.set($any($event.target).value)"></label>
                <label for="co">Check out<input id="co" type="date" [value]="co()" [min]="ci()" (change)="co.set($any($event.target).value)"></label>
                <label for="ad">Guests
                  <select id="ad" (change)="adults.set(+$any($event.target).value)">
                    @for (n of [1,2,3,4,5,6]; track n) { <option [value]="n" [selected]="n === adults()">{{ n }}</option> }
                  </select>
                </label>
                <label for="rm">Rooms
                  <select id="rm" (change)="rooms.set(+$any($event.target).value)">
                    @for (n of [1,2,3,4]; track n) { <option [value]="n" [selected]="n === rooms()">{{ n }}</option> }
                  </select>
                </label>
              </div>
              @if (dateErr()) { <p class="field-err">{{ dateErr() }}</p> }
              @if (capErr()) { <p class="field-err">{{ capErr() }}</p> }
            </div>
            <div class="acts">
              <button class="btn btn-primary" type="button" [disabled]="!!dateErr() || !!capErr()" (click)="step.set(2)">
                Continue to guest details
              </button>
            </div>
            <ul class="assure">
              <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.5l5 5 10-11"/></svg> No card needed, nothing is charged</li>
              <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.5l5 5 10-11"/></svg> Held by the API for this browser</li>
              <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.5l5 5 10-11"/></svg> Cancel any time from My trips</li>
            </ul>
          }

          @if (step() === 2) {
            <h2>Guest details</h2>
            <form class="panel" [formGroup]="f" (ngSubmit)="f.valid && step.set(3)">
              <label for="gname">Full name<input id="gname" formControlName="name" autocomplete="name">
                @if (bad('name')) { <span class="field-err">Enter your full name</span> }
              </label>
              <label for="gmail">Email<input id="gmail" formControlName="email" type="email" autocomplete="email">
                @if (bad('email')) { <span class="field-err">Enter a valid email address</span> }
              </label>
              <label for="gphone">Phone<input id="gphone" formControlName="phone" type="tel" autocomplete="tel">
                @if (bad('phone')) { <span class="field-err">Enter a phone number (7+ digits)</span> }
              </label>
              <label for="gnotes">Special requests (optional)<textarea id="gnotes" formControlName="notes" rows="3"></textarea></label>
              <div class="acts">
                <button type="button" class="btn" (click)="step.set(1)">Back</button>
                <button class="btn btn-primary" type="submit">Continue to confirmation</button>
              </div>
            </form>
          }

          @if (step() === 3) {
            <h2>Confirm</h2>
            <div class="panel">
              <p class="small mut" style="margin-bottom:12px">Payment</p>
              <label class="chk"><input type="radio" name="pay" checked> Pay at the hotel</label>
              <p style="margin-top:12px">
                This is a demo. No card details are collected and nothing is charged. Confirming saves the reservation through the LuxuryStay API,
                where the rooms are held for these dates; it does not reach the hotel.
              </p>
              <label class="chk"><input type="checkbox" #t (change)="agree.set(t.checked)"> I understand this is a demo reservation</label>
            </div>
            <div class="acts">
              <button class="btn" type="button" (click)="step.set(2)">Back</button>
              <button class="btn btn-primary" type="button" [disabled]="!agree() || soldOut()" (click)="confirm()">Confirm reservation</button>
            </div>
          }

          @if (step() === 4) {
            <div class="panel done-card">
              <div class="check"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.5l5 5 10-11"/></svg></div>
              <h2>Reservation saved</h2>
              <p class="mut small" style="margin-bottom:10px">Reference</p>
              <p class="ref">{{ done()?.ref }}</p>
              <p style="margin-top:14px">
                {{ done()?.hotelName }} · {{ done()?.room }}<br>
                <span class="mut small">{{ done()?.checkIn }} → {{ done()?.checkOut }} · {{ done()?.nights }} night{{ (done()?.nights ?? 0) > 1 ? 's' : '' }}</span>
              </p>
              <div class="acts">
                <a class="btn btn-primary" routerLink="/trips">View my trips</a>
                <a class="btn" routerLink="/">Back to home</a>
              </div>
            </div>
          }
        </div>

        <aside class="panel sum">
          <h3>Your stay</h3>
          <p style="font-size:15px;font-weight:700;margin-bottom:2px">{{ hotel()!.name }}</p>
          <p class="small mut" style="margin-bottom:12px">{{ room().name }} · {{ room().beds }}</p>
          @if (stayInfo(); as st) {
            @if (st.left > 0) {
              <p class="small" style="margin-bottom:12px"><span class="chip2 ok">{{ st.left }} room{{ st.left > 1 ? 's' : '' }} left for these dates</span></p>
            } @else if (st.left === 0) {
              <p class="small" style="margin-bottom:12px">
                <span class="chip2 out">Sold out{{ st.soldUntil ? ' until ' + day(st.soldUntil) : '' }}{{ st.freeFrom ? ' · free from ' + day(st.freeFrom) : ' for these dates' }}</span>
              </p>
            }
          }
          <div class="srow"><span>Check in</span><span>{{ day(ci()) }}</span></div>
          <div class="srow"><span>Check out</span><span>{{ day(co()) }}</span></div>
          <div class="srow"><span>Guests / rooms</span><span>{{ adults() }} / {{ rooms() }}</span></div>
          <div class="srow"><span>Rate</span><span>\${{ avgRate() }} × {{ nights() }} night{{ nights() > 1 ? 's' : '' }} × {{ rooms() }}</span></div>
          <div class="srow"><span>Subtotal</span><span>\${{ sub() }}</span></div>
          <div class="srow"><span>Taxes &amp; fees (12%)</span><span>\${{ taxes() }}</span></div>
          <div class="tot"><span>Total (est.)</span><b>\${{ total() }}</b></div>
          <p class="fine">
            @if (room().refundable) { Free cancellation from My trips. } @else { Non-refundable rate. }
            No payment is taken and the hotel is not contacted.
          </p>
        </aside>
      </div>
    }
  </div>`,
})
export class Booking {
  private route = inject(ActivatedRoute);
  private svc = inject(HotelService);
  private fb = inject(FormBuilder);

  labels = ['Room', 'Guest', 'Confirm', 'Done'];
  min = defaultDates().checkIn;

  q = this.route.snapshot.queryParamMap;
  hotelId = signal(this.route.snapshot.paramMap.get('id') || '');
  step = signal(1);
  err = signal('');
  hotel = signal<Hotel | null>(null);
  agree = signal(false);
  done = signal<B | null>(null);

  roomId = signal(this.q.get('room') || 'std');
  adults = signal(+(this.q.get('adults') || 2));
  rooms = signal(+(this.q.get('rooms') || 1));
  ci = signal(this.q.get('in') || defaultDates().checkIn);
  co = signal(this.q.get('out') || defaultDates().checkOut);

  f = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.required, Validators.pattern(/^[+\d][\d\s()-]{6,}$/)]],
    notes: [''],
  });

  /** Room types the API lists for this hotel. */
  rt = computed<RoomType[]>(() => this.hotel()?.roomTypes ?? []);

  /** The rate the API quotes for the chosen dates, so the summary matches the reservation. */
  private stayQuery = computed(() => ({ checkIn: this.ci(), checkOut: this.co(), adults: this.adults(), rooms: this.rooms() }));
  offers = toSignal(
    toObservable(this.stayQuery).pipe(switchMap(q => this.svc.rooms(this.hotelId(), q).pipe(catchError(() => of([] as RoomOffer[]))))),
    { initialValue: [] as RoomOffer[] },
  );

  nights = computed(() => this.svc.nights(this.ci(), this.co()));
  /** Live inventory for the stay plus the next 30 nights. */
  availability = toSignal(
    toObservable(this.ci).pipe(switchMap(ci => this.svc.availability(this.hotelId(), lookaheadWindow(ci)).pipe(catchError(() => of(null))))),
    { initialValue: null },
  );
  stayInfo = computed(() => roomStays(this.availability(), this.ci(), this.co()).get(this.roomId()));
  soldOut = computed(() => this.stayInfo()?.left === 0);
  room = computed<RoomType>(() => this.rt().find(r => r.id === this.roomId()) ?? this.rt()[0] ?? FALLBACK_ROOM);
  dateErr = computed(() => stayError(this.ci(), this.co()));
  day = formatDay;
  capErr = computed(() => this.room().sleeps * this.rooms() < this.adults()
    ? `${ this.room().name } sleeps ${ this.room().sleeps }. Add a room or pick a larger one.` : '');
  /** The API prices each night separately, so the summary reads its own quote instead of multiplying a headline rate. */
  private offer = computed(() => this.offers().find(o => o.id === this.roomId()));
  sub = computed(() => this.offer()?.subtotal ?? this.nightly(this.roomId()) * this.nights() * this.rooms());
  taxes = computed(() => this.offer()?.taxes ?? Math.round(this.sub() * 0.12));
  total = computed(() => this.offer()?.total ?? this.sub() + this.taxes());
  avgRate = computed(() => {
    const n = this.nights() * this.rooms();
    return n > 0 ? Math.round(this.sub() / n) : this.nightly(this.roomId());
  });
  backQ = () => ({ city: this.q.get('city'), in: this.q.get('in'), out: this.q.get('out'), adults: this.adults(), rooms: this.rooms() });

  nightly(id: string) { return this.offers().find(o => o.id === id)?.nightly ?? Math.round(this.hotel()?.pricePerNight ?? 0); }
  bad(c: 'name' | 'email' | 'phone') { const x = this.f.controls[c]; return x.invalid && (x.touched || x.dirty); }

  ngOnInit() {
    this.svc.get(this.hotelId(), { checkIn: this.ci(), checkOut: this.co(), rooms: this.rooms() }).subscribe({
      next: h => this.hotel.set(h),
      error: () => this.err.set('Could not load this hotel. Go back to the results and pick another one.'),
    });
  }

  sending = signal(false);

  confirm() {
    const h = this.hotel(), v = this.f.getRawValue();
    if (!h || this.sending()) return;
    this.sending.set(true);
    this.err.set('');
    this.svc.book({
      hotelId: h.id, roomType: this.roomId(), checkIn: this.ci(), checkOut: this.co(),
      adults: this.adults(), rooms: this.rooms(), guestName: v.name, guestEmail: v.email,
      guestPhone: v.phone, notes: v.notes || undefined,
    }).subscribe({
      next: b => {
        this.sending.set(false);
        this.done.set(b);
        this.step.set(4);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
      error: e => {
        this.sending.set(false);
        this.err.set(describeError(e));
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
    });
  }
}
