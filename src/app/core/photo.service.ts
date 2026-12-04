import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Hotel } from './models';

export interface Photo { src: string; credit?: string; page?: string; real: boolean; }
interface Manifest { hotels: Record<string, { src: string; title: string; page: string; artist: string; license: string }>; fallback: { src: string; page: string; artist: string; license: string; kind: string }[]; }

const STOP = new Set('hotel hotels the de la le les du des and et by of in at resort spa apartments apartment suites suite residence inn'.split(' '));
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const OK_LIC = /^(CC BY(-SA)? [\d.]+|CC0|Public domain|PD)/i;
function km(a: number, b: number, c: number, d: number) { const p = Math.PI / 180, x = Math.sin((c - a) * p / 2) ** 2 + Math.cos(a * p) * Math.cos(c * p) * Math.sin((d - b) * p / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); }
function hash(s: string) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }

@Injectable({ providedIn: 'root' })
export class PhotoService {
  private http = inject(HttpClient);
  private manifest = signal<Manifest | null>(null);
  private mem = new Map<string, Promise<Photo | null>>();
  private active = 0; private waiting: (() => void)[] = [];

  constructor() { this.http.get<Manifest>('img/manifest.json').subscribe({ next: m => this.manifest.set(m), error: () => this.manifest.set({ hotels: {}, fallback: [] }) }); }

  ready() { return this.manifest() !== null; }
  private credit(artist: string, lic: string) { return lic ? `${artist || 'Wikimedia Commons contributor'} · ${lic}` : (artist || 'Wikimedia Commons'); }

  /** Hosted illustrative photo, always available once the manifest is loaded. */
  fallback(h: Hotel): Photo {
    const f = this.manifest()?.fallback ?? [];
    if (!f.length) return { src: '', real: false };
    const x = f[hash(h.id) % f.length];
    return { src: x.src, page: x.page, credit: this.credit(x.artist, x.license), real: false };
  }
  /** Photo baked into the build for this hotel, if we have one. */
  baked(h: Hotel): Photo | null {
    const x = this.manifest()?.hotels[h.id];
    return x ? { src: x.src, page: x.page, credit: this.credit(x.artist, x.license), real: true } : null;
  }

  /** Real photo of this hotel: baked, else a live Wikimedia Commons lookup (cached in this browser). Null when none found. */
  real(h: Hotel): Promise<Photo | null> {
    const b = this.baked(h); if (b) return Promise.resolve(b);
    let p = this.mem.get(h.id);
    if (!p) { p = this.lookup(h); this.mem.set(h.id, p); }
    return p;
  }

  private async slot() { if (this.active >= 3) await new Promise<void>(r => this.waiting.push(r)); this.active++; }
  private free() { this.active--; this.waiting.shift()?.(); }

  private async lookup(h: Hotel): Promise<Photo | null> {
    const key = 'ls_ph_' + h.id;
    try { const c = localStorage.getItem(key); if (c) return JSON.parse(c); } catch {}
    const toks = norm(h.name).split(' ').filter(t => t && !STOP.has(t));
    if (!toks.length || toks.join('').length < 4) return null;
        let found: Photo | null = null, failed = false;
    await this.slot();
    try {
      for (const q of [`"${h.name}" ${h.city}`, `"${h.name}"`]) {
        const u = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', origin: '*', generator: 'search', gsrsearch: 'filetype:bitmap ' + q, gsrnamespace: '6', gsrlimit: '6', prop: 'imageinfo', iiprop: 'url|extmetadata|size', iiurlwidth: '960' });
        const r = await fetch(u);
        if (!r.ok) { failed = true; break; }
        const j = await r.json();
        const pages = Object.values<any>(j.query?.pages ?? {}).sort((a, b) => a.index - b.index);
        for (const pg of pages) {
          const ii = pg.imageinfo?.[0]; if (!ii) continue;
          const em = ii.extmetadata ?? {}, lic: string = em.LicenseShortName?.value ?? '';
          if (!OK_LIC.test(lic) || ii.width < 900 || ii.width < ii.height * 1.1) continue;
          const t = norm(pg.title.replace(/^File:/, ''));
          if (!toks.every(k => t.includes(k))) continue;
          const lat = em.GPSLatitude?.value, lon = em.GPSLongitude?.value;
          const phrase = norm(h.name), rawT: string = pg.title.replace(/^File:/, '');
          const cityOk = (c: string) => !!c && new RegExp('(?<![-\\w])' + c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![-\\w])', 'i').test(rawT);
          const ok = lat && lon ? km(+lat, +lon, h.lat, h.lon) < 3 : t.includes(phrase) && (cityOk(h.city) || cityOk(h.area));
          if (!ok) continue;
          found = { src: ii.thumburl, page: ii.descriptionurl, credit: this.credit((em.Artist?.value ?? '').replace(/<[^>]+>/g, '').trim().slice(0, 80), lic), real: true };
          break;
        }
        if (found) break;
      }
    } catch { failed = true; } finally { this.free(); }
    if (!failed) { try { localStorage.setItem(key, JSON.stringify(found)); } catch {} }
    return found;
  }
}
