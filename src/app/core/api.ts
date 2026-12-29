import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, retry, throwError, timeout } from 'rxjs';
import { Booking, Hotel, HotelAvailability, Photo, RoomOffer } from './models';

/** Where the API lives. The deployed app talks to the Render service; a dev server proxies /api. */
const DEPLOYED_API = 'https://luxurystay-api-tmb8.onrender.com/api';
declare global { interface Window { __LS_API__?: string } }

export function apiBase(): string {
  if (typeof window === 'undefined') return DEPLOYED_API;
  if (window.__LS_API__) return window.__LS_API__;
  const host = location.hostname;
  return host === 'localhost' || host === '127.0.0.1' ? '/api' : DEPLOYED_API;
}

/** The browser's own id, so "My trips" works without an account. */
const GUEST_KEY = 'ls_guest';

/**
 * The token for this page when the browser will not store one.
 *
 * Reading or writing localStorage throws in a browser that denies storage - Safari with cookies
 * blocked, a page inside a sandboxed frame, some privacy modes. An unguarded read here threw while
 * the trips page was still building itself, so the page could never load its list and "Try again"
 * failed the same way every time. Storage is an optimisation for the next visit, never a
 * requirement for this one.
 */
let pageToken: string | null = null;

function storedGuestToken(): string | null {
  try { return localStorage.getItem(GUEST_KEY); } catch { return null; }
}

function rememberGuestToken(token: string): void {
  try { localStorage.setItem(GUEST_KEY, token); } catch { /* denied storage: the token lasts as long as this page */ }
}

export function guestToken(): string {
  const stored = storedGuestToken();
  if (stored) return stored;
  if (pageToken) return pageToken;
  pageToken = (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/-/g, '').slice(0, 24);
  rememberGuestToken(pageToken);
  return pageToken;
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly fieldErrors: Record<string, string[]> = {}) {
    super(message);
  }
}

/** A short sentence a guest can act on. */
export function describeError(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'The booking service is not reachable. Check your connection and try again.';
    return `The booking service answered with ${err.status}. Please try again.`;
  }
  return 'Something went wrong. Please try again.';
}

function toError(err: unknown): ApiError {
  if (err instanceof HttpErrorResponse) {
    const body = err.error as { detail?: string; title?: string; errors?: Record<string, string[]> } | null;
    const message = body?.detail
      ?? (body?.errors ? Object.values(body.errors)[0]?.[0] : undefined)
      ?? (err.status === 0 ? 'The booking service is not reachable. Check your connection and try again.' : body?.title)
      ?? `The booking service answered with ${err.status}.`;
    return new ApiError(message, err.status, body?.errors ?? {});
  }
  return new ApiError('Something went wrong. Please try again.', 0);
}

export interface HotelDto {
  id: string; slug: string; name: string; type: string; city: string; area: string; address: string; country: string;
  lat: number; lon: number; stars: number | null; website?: string; phone?: string; email?: string; wikipedia?: string;
  rooms?: number; checkIn?: string; checkOut?: string; timeZone: string; description?: string; descriptionUrl?: string;
  pricePerNight: number; currency: string; amenities: string[]; photos: Photo[];
  roomTypes?: { id: string; name: string; beds: string; sizeSqm: number; sleeps: number; baseRate: number; perks: string[]; refundable: boolean }[];
  roomsAvailable: number | null; available: boolean; roomTypesAvailable?: number;
}

export interface Paged<T> { items: T[]; page: number; pageSize: number; total: number; totalPages: number; }

export interface BookingDto {
  reference: string; status: string; hotelId: string; hotelName: string; city: string; room: string;
  checkIn: string; checkOut: string; nights: number; adults: number; rooms: number;
  nightlyRate: number; subtotal: number; taxes: number; total: number;
  guest: string; email: string; phone: string; notes?: string; createdAt: string; cancelledAt?: string;
}

export function toHotel(d: HotelDto): Hotel {
  const has = (code: string) => d.amenities.includes(code);
  return {
    id: d.id, name: d.name, type: d.type, city: d.city, area: d.area, address: d.address, country: d.country,
    lat: d.lat, lon: d.lon, stars: d.stars, website: d.website, phone: d.phone, email: d.email, wikipedia: d.wikipedia,
    rooms: d.rooms, checkin: d.checkIn, checkout: d.checkOut, tz: d.timeZone,
    pricePerNight: Math.round(d.pricePerNight), currency: d.currency,
    wifi: has('wifi'), pool: has('pool'), parking: has('parking'), breakfast: has('breakfast'), ac: has('ac'),
    amenities: d.amenities, photos: d.photos, roomsAvailable: d.roomsAvailable, available: d.available,
    roomTypesAvailable: d.roomTypesAvailable,
    description: d.description, descriptionUrl: d.descriptionUrl,
    roomTypes: d.roomTypes?.map(r => ({ id: r.id, name: r.name, beds: r.beds, size: r.sizeSqm, sleeps: r.sleeps, mult: 0, perks: r.perks, refundable: r.refundable, rate: r.baseRate })),
  };
}

export function toBooking(d: BookingDto): Booking {
  return {
    ref: d.reference, hotelId: d.hotelId, hotelName: d.hotelName, city: d.city, room: d.room,
    checkIn: d.checkIn, checkOut: d.checkOut, nights: d.nights, adults: d.adults, rooms: d.rooms,
    total: d.total, guest: d.guest, email: d.email, createdAt: d.createdAt, status: d.status,
  };
}

@Injectable({ providedIn: 'root' })
export class Api {
  private http = inject(HttpClient);
  private base = apiBase();

  private get<T>(path: string, params?: Record<string, string | number | boolean | undefined>): Observable<T> {
    let p = new HttpParams();
    for (const [k, v] of Object.entries(params ?? {})) if (v !== undefined && v !== '') p = p.set(k, String(v));
    return this.http.get<T>(this.base + path, { params: p }).pipe(
      timeout(20000),
      retry({ count: 2, delay: 700 }),
      catchError(e => throwError(() => toError(e))),
    );
  }

  search(q: {
    city: string; checkIn?: string; checkOut?: string; adults?: number; rooms?: number;
    q?: string; minStars?: number; type?: string; amenities?: string;
    minPrice?: number; maxPrice?: number; sort?: string; pageSize?: number;
  }): Observable<Hotel[]> {
    return this.get<Paged<HotelDto>>('/hotels', {
      city: q.city, checkIn: q.checkIn, checkOut: q.checkOut, adults: q.adults, rooms: q.rooms,
      q: q.q, minStars: q.minStars, type: q.type, amenities: q.amenities,
      minPrice: q.minPrice, maxPrice: q.maxPrice, sort: q.sort, pageSize: q.pageSize ?? 60,
    }).pipe(map(r => r.items.map(toHotel)));
  }

  hotel(id: string, stay?: { checkIn?: string; checkOut?: string; rooms?: number }): Observable<Hotel> {
    return this.get<HotelDto>('/hotels/' + encodeURIComponent(id), stay).pipe(map(toHotel));
  }

  rooms(id: string, stay: { checkIn?: string; checkOut?: string; adults?: number; rooms?: number }): Observable<RoomOffer[]> {
    return this.get<RoomOfferDto[]>('/hotels/' + encodeURIComponent(id) + '/rooms', stay).pipe(map(rows => rows.map(toOffer)));
  }

  availability(id: string, stay: { checkIn?: string; checkOut?: string; date?: string }): Observable<HotelAvailability> {
    return this.get('/hotels/' + encodeURIComponent(id) + '/availability', stay);
  }

  cities(): Observable<{ name: string; slug: string; hotelCount: number; timeZone: string }[]> {
    return this.get('/cities');
  }

  book(body: {
    hotelId: string; roomType: string; checkIn: string; checkOut: string; adults: number; rooms: number;
    guestName: string; guestEmail: string; guestPhone: string; notes?: string;
  }): Observable<Booking> {
    return this.http.post<BookingDto>(this.base + '/bookings', body, { headers: { 'X-Guest-Token': guestToken() } }).pipe(
      timeout(20000),
      catchError(e => throwError(() => toError(e))),
      map(toBooking),
    );
  }

  bookings(): Observable<Booking[]> {
    return this.http.get<BookingDto[]>(this.base + '/bookings', { headers: { 'X-Guest-Token': guestToken() } }).pipe(
      timeout(20000),
      retry({ count: 1, delay: 500 }),
      catchError(e => throwError(() => toError(e))),
      map(rows => rows.map(toBooking)),
    );
  }

  cancel(reference: string): Observable<Booking> {
    return this.http.post<BookingDto>(this.base + '/bookings/' + encodeURIComponent(reference) + '/cancel', {}, { headers: { 'X-Guest-Token': guestToken() } }).pipe(
      timeout(20000),
      catchError(e => throwError(() => toError(e))),
      map(toBooking),
    );
  }
}

interface RoomOfferDto { id: string; name: string; beds: string; sizeSqm: number; sleeps: number; perks: string[]; refundable: boolean; nightlyRate: number; subtotal: number; taxes: number; total: number; roomsAvailable: number; available: boolean; }

function toOffer(d: RoomOfferDto): RoomOffer {
  return {
    id: d.id, name: d.name, beds: d.beds, size: d.sizeSqm, sleeps: d.sleeps, perks: d.perks,
    refundable: d.refundable, nightly: Math.round(d.nightlyRate), total: Math.round(d.total),
    taxes: Math.round(d.taxes), subtotal: Math.round(d.subtotal), available: d.available, roomsAvailable: d.roomsAvailable,
  };
}
