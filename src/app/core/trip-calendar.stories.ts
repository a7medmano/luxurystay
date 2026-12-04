import type { Meta, StoryObj } from '@storybook/angular';
import { TripCalendar } from './trip-calendar';
import { Booking } from './models';

const b = (ref: string, hotelName: string, checkIn: string, checkOut: string): Booking =>
  ({ ref, hotelId: ref, hotelName, city: 'Paris', room: 'Standard Room', checkIn, checkOut, nights: 3, adults: 2, rooms: 1, total: 900, guest: 'Guest', email: 'g@example.com', createdAt: '2026-01-01' });

const meta: Meta<TripCalendar> = { title: 'Components/TripCalendar', component: TripCalendar, parameters: { layout: 'padded' } };
export default meta;
type S = StoryObj<TripCalendar>;
export const TwoStays: S = { args: { bookings: [b('LS1', 'Hôtel de Crillon', '2026-12-09', '2026-12-12'), b('LS2', 'Savoy Hotel', '2026-12-20', '2026-12-24')] } };
export const Empty: S = { args: { bookings: [] } };
