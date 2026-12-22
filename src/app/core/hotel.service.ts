import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay } from 'rxjs';
import { Api } from './api';
import { Booking, Hotel, RoomOffer } from './models';
import { nightsBetween } from './dates';

export interface StayQuery { checkIn?: string; checkOut?: string; adults?: number; rooms?: number; }

export interface BookingRequest {
  hotelId: string; roomType: string; checkIn: string; checkOut: string; adults: number; rooms: number;
  guestName: string; guestEmail: string; guestPhone: string; notes?: string;
}

/**
 * The app's single door to the LuxuryStay API: hotels, per-night availability and reservations.
 * Search results and hotel details are cached per stay, so going back to a page does not repeat the call.
 */
@Injectable({ providedIn: 'root' })
export class HotelService {
  private api = inject(Api);
  private cache = new Map<string, Observable<unknown>>();

  private cached<T>(key: string, f: () => Observable<T>): Observable<T> {
    let c = this.cache.get(key) as Observable<T> | undefined;
    if (!c) { c = f().pipe(shareReplay(1)); this.cache.set(key, c); }
    return c;
  }

  /** Drops a cached search so a failed request can be retried. */
  clear(city: string) {
    for (const key of [...this.cache.keys()]) if (key.startsWith('s:' + city.toLowerCase())) this.cache.delete(key);
  }

  search(city: string, stay: StayQuery = {}): Observable<Hotel[]> {
    const key = `s:${city.toLowerCase()}:${stay.checkIn ?? ''}:${stay.checkOut ?? ''}:${stay.adults ?? 2}:${stay.rooms ?? 1}`;
    return this.cached(key, () => this.api.search({
      city, checkIn: stay.checkIn, checkOut: stay.checkOut, adults: stay.adults ?? 2, rooms: stay.rooms ?? 1, pageSize: 60,
    }));
  }

  get(id: string, stay: StayQuery = {}): Observable<Hotel> {
    const key = `h:${id}:${stay.checkIn ?? ''}:${stay.checkOut ?? ''}:${stay.rooms ?? 1}`;
    return this.cached(key, () => this.api.hotel(id, stay));
  }

  rooms(id: string, stay: { checkIn?: string; checkOut?: string; adults?: number; rooms?: number } = {}): Observable<RoomOffer[]> {
    return this.api.rooms(id, stay);
  }

  availability(id: string, stay: { checkIn?: string; checkOut?: string; date?: string }) {
    return this.api.availability(id, stay);
  }

  nights(a: string, b: string) { return nightsBetween(a, b); }

  book(request: BookingRequest): Observable<Booking> { return this.api.book(request); }
  bookings(): Observable<Booking[]> { return this.api.bookings(); }
  cancelBooking(reference: string): Observable<Booking> { return this.api.cancel(reference); }
}
