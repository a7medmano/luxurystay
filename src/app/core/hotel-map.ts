import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterNextRender, effect, input, viewChild } from '@angular/core';
import * as L from 'leaflet';

/** Interactive Leaflet map with one marker. Tiles come from OpenStreetMap; the marker is a CSS pin, so no image assets are needed. */
@Component({
  selector: 'app-hotel-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `<div #host role="region" [attr.aria-label]="'Map of ' + name()"
     class="h-[220px] w-full overflow-hidden rounded-[14px] bg-card"></div>`,
})
export class HotelMap implements OnDestroy {
  lat = input.required<number>();
  lon = input.required<number>();
  name = input('Hotel');
  host = viewChild.required<ElementRef<HTMLDivElement>>('host');

  private map?: L.Map;
  private marker?: L.Marker;

  constructor() {
    afterNextRender(() => {
      this.map = L.map(this.host().nativeElement, { zoomControl: true, scrollWheelZoom: false, attributionControl: true }).setView([this.lat(), this.lon()], 16);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(this.map);
      const icon = L.divIcon({ className: 'ls-pin', html: '<span></span>', iconSize: [26, 26], iconAnchor: [13, 26] });
      this.marker = L.marker([this.lat(), this.lon()], { icon, title: this.name(), alt: this.name() }).addTo(this.map);
      setTimeout(() => this.map?.invalidateSize());
    });
    effect(() => {
      const ll: L.LatLngTuple = [this.lat(), this.lon()];
      this.marker?.setLatLng(ll); this.map?.setView(ll);
    });
  }

  ngOnDestroy() { this.map?.remove(); }
}
