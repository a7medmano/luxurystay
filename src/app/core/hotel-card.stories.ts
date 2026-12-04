import type { Meta, StoryObj } from '@storybook/angular';
import { HotelCard } from './hotel-card';
import { Hotel } from './models';

const base: Hotel = { id: 'R1060804', name: 'Hôtel de Crillon', type: 'Hotel', city: 'Paris', area: '8th arrondissement', address: '10 place de la Concorde', country: 'France', lat: 48.8657, lon: 2.3211, stars: 5, pricePerNight: 252, wifi: true };

const meta: Meta<HotelCard> = { title: 'Components/HotelCard', component: HotelCard, args: { h: base } };
export default meta;
type S = StoryObj<HotelCard>;

export const FiveStar: S = {};
export const NoStars: S = { args: { h: { ...base, id: 'N1', name: 'Hotel Without a Rating', stars: null, pricePerNight: 80 } } };
export const GuestHouse: S = { args: { h: { ...base, id: 'N2', name: 'Little Guest House', type: 'Guest house', stars: 2, pricePerNight: 58 } } };
