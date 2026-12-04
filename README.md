# LuxuryStay

Built: 2026

A hotel booking front end built with Angular. Search real hotels by city, dates and guests, filter and sort
the results, open a hotel page with rooms and rates, and reserve a room in a few steps. It has no backend:
reservations are saved in the browser's localStorage only, and no payment is taken.

Live: https://luxurystay-ng.vercel.app/

## Screenshots

Live demo: https://luxurystay-ng.vercel.app/

<p>
  <img src="docs/screenshots/desktop.webp" alt="luxurystay on desktop" width="68%" />
  <img src="docs/screenshots/mobile.webp" alt="luxurystay on a phone" width="22%" />
</p>

## Stack

- Angular 22.3 (standalone components, signals, built-in control flow), TypeScript 6.0, RxJS 7.8
- `HttpClient` with a functional interceptor that drives the loading bar
- Hash routing (`withHashLocation`), so the build runs from any static host or subfolder
- **PrimeNG 21** (Aura theme, dark): date pickers in the search bar, toast notifications, tags
- **FullCalendar 6**: month calendar of saved reservations on the My trips page
- **Leaflet**: interactive hotel map (OpenStreetMap tiles) on the hotel page
- **Angular CDK**: Dialog (focus trap, Escape to close) for the cancel confirmation, `LiveAnnouncer` for screen-reader result counts
- **Storybook 11**: stories for the hotel card, trip calendar and confirm dialog
- **Date and time handling** in `core/dates.ts`: stay dates are plain calendar days, nights are counted in UTC so DST never changes them, ranges use `Intl.DateTimeFormat.formatRange`, relative text uses `Intl.RelativeTimeFormat`, and the hotel page shows the hotel's local time and UTC offset from its IANA time zone
- Plain SCSS for the design system, fonts Bricolage Grotesque and Archivo from Google Fonts
- No backend, no API keys, no environment variables
- Node 20+ and npm 10+. `.npmrc` sets `legacy-peer-deps` because PrimeNG 21 declares Angular 21 as its peer; it runs on Angular 22 here. (PrimeNG 22 shows a licence banner without a key, so 21, which is MIT, is used.)

## Run locally

```bash
npm install
npm start        # http://localhost:4200
npm test         # unit tests (Vitest through the Angular test builder)
npm run storybook   # component stories on http://localhost:6006
```

## Build

```bash
npx ng build --base-href ./
```

Output: `dist/luxurystay/browser`. Asset paths are relative and routes live after `#`, so no rewrites are needed.

## Deploy

Any static host works. Upload the contents of `dist/luxurystay/browser` so `index.html` is at the web root.
On Vercel: framework preset Angular (or Other), output directory `dist/luxurystay/browser`.
This folder is not a git repository and has no `.vercel` link, so nothing deploys automatically.

## Tests

20 unit tests (Vitest, run with `npm test`): date maths across DST and leap days, stay validation, time zone offsets,
the search bar (seeding, check-out follows check-in, past dates and empty city rejected, ISO query params), and the
booking storage in `HotelService`. There is no automated end-to-end suite in the repo; the search, hotel page, booking,
calendar and cancel flow was driven in headless Chrome by hand-written scripts during development and is not included.

## Folder structure

```
src/app/
  app.ts, app.html     shell: header, footer, mobile menu, loading bar
  app.routes.ts        routes: /, /hotels, /hotel/:id, /book/:id, /trips
  core/                models, hotel.service (API calls), dates (date/time helpers), photo.service, search bar (PrimeNG),
                       hotel card, hotel map (Leaflet), trip calendar (FullCalendar), confirm dialog (CDK), loading interceptor
  core/*.stories.ts    Storybook stories
  core/*.spec.ts       unit tests
  pages/               home, results, detail, booking, trips
src/styles.scss        design tokens and all styles
public/img/            hero, city, hotel and fallback photos, plus manifest.json
```

## What is real vs demo

**Real, fetched live in the browser** (free, no API keys):

- Hotel names, addresses, coordinates: OpenStreetMap via Photon (photon.komoot.io)
- Hotel details (stars, website, phone, amenities): Nominatim (nominatim.openstreetmap.org)
- City geocoding: Open-Meteo geocoding API
- Hotel descriptions: Wikipedia summary API, when the OSM entry links a Wikipedia page
- Map: Leaflet with OpenStreetMap tiles
- Photos for hotels without a bundled one: live Wikimedia Commons lookup, cached in localStorage
- Bundled photos: 16 hotels have a freely licensed Wikimedia Commons photo of that exact hotel, with author and licence credited on the image
- Hero and city photos: Wikimedia Commons, credited on the home page

The public Photon and Nominatim servers are rate limited, so heavy use can slow or fail searches.

**Demo, generated in the app** (labelled as estimates in the UI):

- Nightly rates: derived from star rating plus a per-hotel offset. Not live prices.
- Room types and their prices: four fixed types (Standard, Deluxe, Family, Executive Suite) with price multipliers.
- Taxes: a flat 12%.
- Cancellation terms.
- There is no live availability, inventory or pricing feed.

**Stored only in the browser:**

- Reservations: localStorage key `ls_bookings`. Confirming saves the reservation on the device and does not contact
  any hotel. No card is collected and nothing is charged.
- "My trips" reads only from that local list.

**Photos:** no hotel-website images are in the repository. Every photo of a specific hotel is a freely licensed
Wikimedia Commons image (CC BY, CC BY-SA or CC0) with author and licence shown on the image. 16 hotels ship with
one bundled; others are looked up live on Commons, and only accepted when the file name carries the full hotel name
and the location matches. Hotels with no match show one of 8 bundled stock images labelled "Illustrative photo",
never a photo of a different hotel.
