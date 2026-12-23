# LuxuryStay

Built: 2026

A hotel booking app: search hotels by city, dates and guests, filter and sort the results, open a hotel page
with rooms, rates and a month-by-month availability calendar, and reserve a room in a few steps.

The catalogue, rates, availability and reservations all come from a real ASP.NET Core API backed by PostgreSQL,
so the app works the same on any device and "My trips" survives a cleared browser.

- App: https://luxurystay-ng.vercel.app/

The API runs on a free Render instance, so the first request after a quiet spell can take ~30 seconds to wake.

<p>
  <img src="docs/screenshots/desktop.webp" alt="LuxuryStay on desktop" width="68%" />
  <img src="docs/screenshots/mobile.webp" alt="LuxuryStay on a phone" width="22%" />
</p>

## Repository layout

```
src/                    Angular 22 app (standalone components, signals)
api/LuxuryStay.Api/     ASP.NET Core 11 API (minimal APIs, EF Core, Npgsql)
api/Dockerfile          Container image used by Render
```

## API

The routes below are relative to the API base path used by the app.

| Method | Path | What it does |
| --- | --- | --- |
| `GET` | `/health` | Service and database status, plus the seeded hotel count |
| `GET` | `/cities` | Cities with a hotel count, for the search bar and the destinations grid |
| `GET` | `/hotels` | Search (each result carries `roomsAvailable` and `roomTypesAvailable` for the dates): `city`, `q`, `minStars`, `type`, `amenities` (repeatable), `minPrice`, `maxPrice`, `checkIn`, `checkOut`, `adults`, `rooms`, `sort`, `page`, `pageSize` |
| `GET` | `/hotels/{id}` | One hotel with photos, amenities and its room types |
| `GET` | `/hotels/{id}/rooms` | Room types with the nightly rate for a stay (`checkIn`, `checkOut`) |
| `GET` | `/hotels/{id}/availability` | Rooms left for one night (`date`) or each night of a range (`checkIn`, `checkOut`) |
| `POST` | `/bookings` | Create a reservation, returns the booking with a reference |
| `GET` | `/bookings` | The caller's reservations (guest token header) |
| `GET` | `/bookings/{reference}` | One reservation |
| `POST` | `/bookings/{reference}/cancel` | Cancel a reservation |
| `DELETE` | `/bookings/{reference}` | Same as cancel |

Set `API_BASE_URL` to the API base path for your local or configured environment, and `GUEST_TOKEN` to a unique guest identifier before running these examples.

Search example:

```bash
curl "${API_BASE_URL}/hotels?city=Dubai&checkIn=2027-01-05&checkOut=2027-01-08&adults=2&rooms=1&minStars=5&sort=price"
```

Reserve example (the guest token is any id the browser generates once and keeps in `localStorage`; it is how a
guest sees their own bookings without an account):

```bash
export GUEST_TOKEN="replace-with-a-unique-guest-id"
curl -X POST "${API_BASE_URL}/bookings" \
  -H 'Content-Type: application/json' \
  -H "X-Guest-Token: ${GUEST_TOKEN}" \
  -d '{"hotelId":"h-tel-raphael-n926929568","roomType":"dlx","checkIn":"2027-01-05","checkOut":"2027-01-08","adults":2,"rooms":1,"guestName":"Test Guest","guestEmail":"guest@example.com","guestPhone":"+1-202-555-0142"}'
```

Errors follow RFC 9457 (`application/problem+json`) with `type`, `title`, `status`, `detail`, `instance` and a
`traceId`. Validation failures return 400 with an `errors` object keyed by field; a missing hotel or booking is
404; a room that is no longer available is 409.

## Data

The app reads availability live: search cards show how many room types are bookable for the chosen dates, the
hotel page lists rooms left on each night of the stay and a calendar of rooms left per night for the next
months, and a room that is sold out says which night it frees up on.

`api/LuxuryStay.Api/Data/seed-hotels.json` is an embedded resource with 48 properties across eight cities
(Bangkok, Cairo, Dubai, Istanbul, London, New York, Paris, Rome). Each hotel has its address and coordinates
from OpenStreetMap, photos with credits from Wikimedia Commons, amenities, and four room types. Seeding runs
once on an empty database and writes per-night availability for the next 180 nights.

Hotel names, addresses and photos are real (OpenStreetMap, Wikimedia Commons). Rates, availability and room
types are sample data generated for this project.

## Database

The API expects a PostgreSQL database and keeps everything in its own schema, so it can share an instance with
other apps:

- `Database:Schema` (or `LUXURYSTAY_SCHEMA`) sets the schema, default `luxurystay`.
- The connection string is built with `Search Path` set to that schema and EF Core keeps its migrations history
  in `__EFMigrationsHistory` inside it, so nothing is ever created in or dropped from `public`.
- Migrations are applied automatically at startup.

## Run locally

Requirements: .NET 11 SDK, Node 20+ and a PostgreSQL 14+ database.

```bash
# API on localhost:5080
cd api/LuxuryStay.Api
export ConnectionStrings__LuxuryStay="Host=localhost;Port=5432;Database=luxurystay;Username=postgres;Password=postgres"
dotnet run

# App on http://localhost:4200, calling the API through the dev proxy in proxy.conf.json
npm install
npm start
```

`npm test` runs the unit tests (Vitest through the Angular test builder).

## Deploy

- **API** – Render web service from `api/Dockerfile`, root directory `api`. Environment variables:
  `DATABASE_URL` (Render Postgres connection string), `LUXURYSTAY_SCHEMA=luxurystay`,
  `CORS_ORIGINS=https://luxurystay-ng.vercel.app,http://localhost:4200`. Render sets `PORT`; the app binds to it.
- **App** – Vercel, static build. `vercel.json` builds `dist/luxurystay/browser` with `@vercel/static-build` and
  serves it with a filesystem fallback. The API base URL is chosen in `src/app/core/api.ts`: `/api` on
  localhost (dev proxy) and the configured production service elsewhere, unless `window.__LS_API__` overrides it.

## Stack

- **Angular 22.3** – standalone components, signals, built-in control flow, hash routing (`withHashLocation`)
- **ASP.NET Core 11** – minimal APIs, EF Core 11, Npgsql, RFC 9457 problem details
- **PostgreSQL** – hotels, photos, amenities, room types, per-night availability, bookings
- **Tailwind CSS 4** utilities plus a Sass token layer (`src/styles/_tokens.scss`): colours, radii, type,
  spacing and breakpoints live as Sass variables and are emitted as CSS custom properties; component styles are
  written as Tailwind utilities in `src/styles.scss` and the component stylesheets
- **PrimeNG 21** (Aura, dark) date pickers, toasts and tags, **FullCalendar 6** for the trips calendar,
  **Leaflet** for the hotel map, **Angular CDK** for the cancel dialog
- **Storybook 11** stories for the hotel card, trip calendar and confirm dialog
- Fonts Bricolage Grotesque and Archivo from Google Fonts

## Credits

Hotel data © OpenStreetMap contributors. Photos from Wikimedia Commons under their own licences, credited on
each image. Map tiles © OpenStreetMap contributors.

## How the tests run

`npm test` runs the Angular unit tests through `@angular/build:unit-test` with the **vitest** runner,
which is what `angular.json` configures. It is not karma: passing `--browsers=...` fails with
"the browsers option requires @vitest/browser-playwright", because that flag belongs to a runner this
project does not use. `npm test -- --watch=false` is the whole command, and CI runs exactly that.
