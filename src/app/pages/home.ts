import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HotelService } from '../core/hotel.service';
import { Hotel } from '../core/models';
import { SearchBar, defaultDates } from '../core/search-bar';
import { HotelCard } from '../core/hotel-card';

const DESTS = [
  { name: 'Dubai', slug: 'dubai', note: 'Beach resorts & skyline' },
  { name: 'Paris', slug: 'paris', note: 'Palaces & boutiques' },
  { name: 'London', slug: 'london', note: 'Riverside & West End' },
  { name: 'Cairo', slug: 'cairo', note: 'Nile-view city hotels' },
  { name: 'Istanbul', slug: 'istanbul', note: 'Bosphorus & old city' },
  { name: 'New York', slug: 'new-york', note: 'Midtown & downtown' },
  { name: 'Rome', slug: 'rome', note: 'Around the historic centre' },
  { name: 'Bangkok', slug: 'bangkok', note: 'Riverside & Sukhumvit' },
];


const CREDITS = [
  { city: 'Dubai', artist: 'Francisco Anzola', lic: 'CC BY 2.0', page: 'https://en.wikipedia.org/wiki/File:Burj_Khalifa_2021.jpg' },
  { city: 'Paris', artist: 'Yann Caradec', lic: 'CC BY-SA 2.0', page: 'https://commons.wikimedia.org/wiki/File:La_Tour_Eiffel_vue_de_la_Tour_Saint-Jacques,_Paris_ao%C3%BBt_2014_(2).jpg' },
  { city: 'London', artist: 'Ilya Grigorik', lic: 'CC BY-SA 3.0', page: 'https://commons.wikimedia.org/wiki/File:London_Skyline_(125508655).jpeg' },
  { city: 'Cairo', artist: 'Wael El Sisi', lic: 'CC BY-SA 3.0', page: 'https://commons.wikimedia.org/wiki/File:Cairo_From_Tower_(cropped).jpg' },
  { city: 'Istanbul', artist: 'Hunanuk', lic: 'CC0', page: 'https://commons.wikimedia.org/wiki/File:Historical_peninsula_and_modern_skyline_of_Istanbul.jpg' },
  { city: 'New York', artist: 'Dllu', lic: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:View_of_Empire_State_Building_from_Rockefeller_Center_New_York_City_dllu_(cropped).jpg' },
  { city: 'Rome', artist: 'FeaturedPics', lic: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:Colosseo_2020.jpg' },
  { city: 'Bangkok', artist: 'Ninara', lic: 'CC BY 2.0', page: 'https://commons.wikimedia.org/wiki/File:4Y1A1159_Bangkok_(33536795515).jpg' },
];

@Component({
  imports: [SearchBar, HotelCard, RouterLink],
  template: `
  <section class="hero">
    <div class="hero-card">
      <div class="hero-media">
        <picture>
          <source media="(max-width: 999px)" srcset="img/hero/hero-tall.webp">
          <img src="img/hero/hero-wide.webp" width="1920" height="1000" alt="Atlantis The Palm hotel in Dubai at sunset" fetchpriority="high">
        </picture>
        <div class="shade"></div>
        <div class="glow g1"></div>
        <div class="glow g2"></div>
        <div class="grid-lines"></div>
      </div>

      <div class="hero-inner">
        <p class="kicker">Real hotels · honest estimates</p>
        <h1 class="display">Experience <span class="grad-text">luxury</span><br>&amp; comfort</h1>
        <p class="lede">Find a hotel by city, dates and guests, compare rooms side by side, and hold a reservation in three steps. No account, no card, nothing charged.</p>
        <div class="hero-cta">
          <a class="btn btn-primary" routerLink="/hotels" [queryParams]="qp()">
            Explore hotels
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
          </a>
          <a class="btn btn-ghost" href="/" (click)="jump('how'); $event.preventDefault()">How it works</a>
        </div>
        <div class="hero-search"><app-search-bar [init]="{city:'Dubai'}" /></div>
        <p class="hero-credit">
          Hero photo: Atlantis The Palm at sunset, Sergio Boscaino, CC BY 2.0 ·
          <a href="https://en.wikipedia.org/wiki/File:Hotel_Atlantis_at_Sunset,_The_Palm_-_Dubai_(49510861268).jpg" target="_blank" rel="noopener">Wikimedia Commons</a>
        </p>
      </div>
    </div>
  </section>

  <section class="wrap section" id="popular">
    <div class="section-head">
      <div><p class="kicker">Trending in Dubai</p><h2 class="h2">Popular hotels</h2></div>
      <a class="link-arrow" routerLink="/hotels" [queryParams]="qp()">
        All Dubai hotels
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
      </a>
    </div>
    @if (err()) {
      <div class="err">
        <span>{{ err() }}</span>
        <button class="btn btn-sm" type="button" (click)="load()">Try again</button>
      </div>
    }
    <div class="cards">
      @if (!hotels().length && !err()) { @for (i of [1,2,3,4]; track i) { <div class="sk card"></div> } }
      @for (h of hotels(); track h.id) { <app-hotel-card [h]="h" [params]="qp()" /> }
    </div>
  </section>

  <section class="wrap section" id="destinations">
    <div class="section-head">
      <div>
        <p class="kicker">Where to next</p>
        <h2 class="h2">Popular destinations</h2>
        <p class="lede" style="margin-top:10px">Eight cities we can search right now. Pick one to see the hotels OpenStreetMap knows about there.</p>
      </div>
    </div>
    <div class="dests">
      @for (d of dests; track d.name) {
        <a class="dest" routerLink="/hotels" [queryParams]="{city: d.name, in: dates.checkIn, out: dates.checkOut, adults: 2, rooms: 1}">
          <img [src]="'img/dest/' + d.slug + '.webp'" [alt]="d.name + ' city view'" width="900" height="675" loading="lazy" decoding="async">
          <div class="dshade"></div>
          <div class="dtext"><b>{{ d.name }}</b><small>{{ d.note }}</small></div>
        </a>
      }
    </div>
    <p class="note">
      City photos from Wikimedia Commons:
      @for (c of credits; track c.city) {
        <a [href]="c.page" target="_blank" rel="noopener">{{ c.city }} — {{ c.artist }} ({{ c.lic }})</a>@if (!$last) {, }
      }
    </p>
  </section>

  <section class="wrap section" id="how">
    <div class="section-head">
      <div><p class="kicker">How it works</p><h2 class="h2">Three steps to a room</h2></div>
    </div>
    <div class="feat">
      <div class="feat-card">
        <span class="num">01</span>
        <h3>Search real hotels</h3>
        <p>Properties come from OpenStreetMap, so names, addresses and locations are real places you can check on a map.</p>
      </div>
      <div class="feat-card">
        <span class="num">02</span>
        <h3>Compare rooms</h3>
        <p>Every hotel page lists room types, what each sleeps, and what the API charges for your dates and party.</p>
      </div>
      <div class="feat-card">
        <span class="num">03</span>
        <h3>Reserve through the API</h3>
        <p>A reservation is held by the API against this browser, and it never reaches the hotel.</p>
      </div>
    </div>
  </section>`,
})
export class Home {
  private svc = inject(HotelService);
  dates = defaultDates();
  dests = DESTS;
  credits = CREDITS;
  hotels = signal<Hotel[]>([]);
  err = signal('');

  qp = () => ({ city: 'Dubai', in: this.dates.checkIn, out: this.dates.checkOut, adults: 2, rooms: 1 });

  ngOnInit() { this.load(); }

  jump(id: string) { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

  load() {
    this.err.set('');
    this.hotels.set([]);
    this.svc.search('Dubai', { checkIn: this.dates.checkIn, checkOut: this.dates.checkOut, adults: 2, rooms: 1 }).subscribe({
      next: hs => {
        const ranked = hs.filter(h => h.stars || h.website);
        this.hotels.set((ranked.length >= 4 ? ranked : hs).slice(0, 4));
      },
      error: () => this.err.set('The hotel service did not respond. Check your connection and try again.'),
    });
  }
}
