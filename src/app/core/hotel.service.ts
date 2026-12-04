import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, of, shareReplay, catchError, tap, switchMap } from 'rxjs';
import { Hotel, RoomType, Booking } from './models';
import { nightsBetween } from './dates';

const NOM = 'https://nominatim.openstreetmap.org';
const PHOTON = 'https://photon.komoot.io/api/';

export const ROOM_TYPES: RoomType[] = [
  { id: 'std', name: 'Standard Room', beds: '1 queen bed', size: 24, sleeps: 2, mult: 1, perks: ['Free cancellation', 'Wi-Fi'], refundable: true },
  { id: 'dlx', name: 'Deluxe Room', beds: '1 king bed', size: 32, sleeps: 2, mult: 1.35, perks: ['Free cancellation', 'Breakfast included'], refundable: true },
  { id: 'fam', name: 'Family Room', beds: '2 double beds', size: 42, sleeps: 4, mult: 1.7, perks: ['Breakfast included', 'Free cancellation'], refundable: true },
  { id: 'sui', name: 'Executive Suite', beds: '1 king bed + lounge', size: 58, sleeps: 3, mult: 2.4, perks: ['Breakfast included', 'Lounge access', 'Non-refundable'], refundable: false },
];

function hash(s: string) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }

@Injectable({ providedIn: 'root' })
export class HotelService {
  private http = inject(HttpClient);
  private cache = new Map<string, Observable<any>>();

  private cached<T>(key: string, f: () => Observable<T>): Observable<T> {
    let c = this.cache.get(key);
    if (!c) { c = f().pipe(shareReplay(1)); this.cache.set(key, c); }
    return c;
  }

  /** Drops a cached search so a failed request can be retried. */
  clear(city: string) { this.cache.delete('s:' + city.toLowerCase()); }

  private build(id: string, name: string, p: any, lat: number, lon: number, t: any = {}): Hotel {
    const stars = t.stars ? parseInt(t.stars, 10) : NaN;
    const st = stars >= 1 && stars <= 5 ? stars : null;
    const base = ({ 5: 260, 4: 150, 3: 95, 2: 58, 1: 38 } as any)[st ?? 0] ?? 80;
    const typeLabel = p.type === 'guest_house' ? 'Guest house' : /apart|suites|residen/i.test(name) ? 'Apartments' : 'Hotel';
    const yn = (v: any) => v === undefined ? undefined : /^(yes|wlan|free)$/i.test(v);
    return {
      id, name, type: typeLabel, city: p.city || p.county || p.state || '', area: p.district || p.locality || '',
      address: [p.housenumber, p.street].filter(Boolean).join(' '), country: p.country || '', lat, lon, stars: st,
      website: t.website || t['contact:website'], phone: t.phone || t['contact:phone'], email: t.email || t['contact:email'],
      wikipedia: t.wikipedia, rooms: t.rooms ? +t.rooms : undefined, checkin: t.check_in, checkout: t.check_out,
      pricePerNight: Math.round(base * (0.85 + (hash(id) % 35) / 100)),
      wifi: yn(t.internet_access), pool: yn(t.swimming_pool), parking: yn(t.parking), breakfast: yn(t.breakfast), ac: yn(t.air_conditioning),
    };
  }

  /** Adds stars, website, phone etc. from OpenStreetMap tags (one batched lookup). Fails soft. */
  private enrich(hs: Hotel[]): Observable<Hotel[]> {
    if (!hs.length) return of(hs);
    const ids = hs.map(h => h.id).join(',');
    return this.http.get<any[]>(`${NOM}/lookup?osm_ids=${ids}&format=jsonv2&extratags=1&accept-language=en`).pipe(
      map(rs => {
        const m = new Map(rs.map(r => [(r.osm_type[0].toUpperCase() + r.osm_id), r.extratags || {}]));
        return hs.map(h => { const t = m.get(h.id); return t ? this.build(h.id, h.name, { type: h.type === 'Guest house' ? 'guest_house' : '', city: h.city, district: h.area, country: h.country, street: h.address }, h.lat, h.lon, t) : h; });
      }),
      catchError(() => of(hs)));
  }

  private remember(hs: Hotel[]) { try { hs.forEach(h => sessionStorage.setItem('ls_h_' + h.id, JSON.stringify(h))); } catch {} }

  search(city: string): Observable<Hotel[]> {
    return this.cached('s:' + city.toLowerCase(), () =>
      this.http.get<any>(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en`).pipe(
        switchMap(g => {
          const c = g.results?.[0];
          if (!c) return of([] as Hotel[]);
          const d = 0.14, bbox = [c.longitude - d, c.latitude - d, c.longitude + d, c.latitude + d].join(',');
          return this.http.get<any>(`${PHOTON}?q=hotel&bbox=${bbox}&osm_tag=tourism:hotel&limit=40&lang=en`).pipe(
            map(r => {
              const seen = new Set<string>();
              return (r.features as any[]).filter(f => f.properties.name).map(f => this.build(f.properties.osm_type + f.properties.osm_id, f.properties.name, f.properties, f.geometry.coordinates[1], f.geometry.coordinates[0]))
                .filter(h => !seen.has(h.id) && seen.add(h.id));
            }),
            switchMap(hs => this.enrich(hs)), map(hs => hs.map(h => ({ ...h, tz: c.timezone as string | undefined }))), tap(hs => this.remember(hs)));
        })));
  }

  get(id: string): Observable<Hotel> {
    return this.cached('h:' + id, () => {
      let h: Hotel | null = null;
      try { h = JSON.parse(sessionStorage.getItem('ls_h_' + id) || 'null'); } catch {}
      if (h) return of(h);
      return this.http.get<any[]>(`${NOM}/lookup?osm_ids=${id}&format=jsonv2&addressdetails=1&extratags=1&namedetails=1&accept-language=en`).pipe(
        map(rs => {
          if (!rs.length) throw new Error('Hotel not found');
          const r = rs[0], a = r.address || {};
          return this.build(id, r.name || r.namedetails?.name || 'Hotel', { type: r.type, city: a.city || a.town || a.state, district: a.suburb, street: a.road, housenumber: a.house_number, country: a.country }, +r.lat, +r.lon, r.extratags || {});
        }));
    });
  }

  wiki(title: string): Observable<{ img?: string; text?: string; url?: string } | null> {
    const t = title.replace(/^[a-z-]+:/, '');
    return this.cached('w:' + title, () =>
      this.http.get<any>(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(t)}`).pipe(
        map(r => ({ img: r.thumbnail?.source ? r.thumbnail.source.replace(/\/\d+px-/, '/960px-') : r.originalimage?.source, text: r.extract, url: r.content_urls?.desktop?.page })),
        catchError(() => of(null))));
  }

  nights(a: string, b: string) { return nightsBetween(a, b); }

  // Bookings are stored in this browser only (no backend).
  bookings(): Booking[] { try { return JSON.parse(localStorage.getItem('ls_bookings') || '[]'); } catch { return []; } }
  saveBooking(b: Booking) { localStorage.setItem('ls_bookings', JSON.stringify([b, ...this.bookings()])); }
  cancelBooking(ref: string) { localStorage.setItem('ls_bookings', JSON.stringify(this.bookings().filter(b => b.ref !== ref))); }
}
