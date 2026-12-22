import { addDays } from './dates';
import { HotelAvailability, RoomAvailability, RoomStay } from './models';

/** How many nights ahead the app looks when it explains when a sold-out room frees up. */
export const LOOKAHEAD_NIGHTS = 30;

/**
 * Reads the availability the API returns for a date window and answers, per room type,
 * how many rooms are left for the stay and, when it is sold out, the next date that is free.
 */
export function roomStays(data: HotelAvailability | null, checkIn: string, checkOut: string): Map<string, RoomStay> {
  const out = new Map<string, RoomStay>();
  if (!data) return out;
  for (const room of data.roomTypes) {
    out.set(room.roomTypeId, stayFor(room, checkIn, checkOut));
  }
  return out;
}

function stayFor(room: RoomAvailability, checkIn: string, checkOut: string): RoomStay {
  const stayNights = room.nights.filter(n => n.date >= checkIn && n.date < checkOut);
  // No rows for these nights means the API holds no inventory that far ahead: leave it unstated.
  if (!stayNights.length) return { left: -1 };
  const left = Math.min(...stayNights.map(n => n.roomsAvailable));
  if (left > 0) return { left };

  const free = room.nights.find(n => n.date >= checkIn && n.roomsAvailable > 0);
  if (!free) return { left: 0 };
  const freeFrom = free.date;
  const soldUntil = addDays(freeFrom, -1);
  return { left: 0, freeFrom, soldUntil: soldUntil >= checkIn ? soldUntil : undefined };
}

/** The window the availability request covers: the stay itself plus the look-ahead. */
export function lookaheadWindow(checkIn: string): { checkIn: string; checkOut: string } {
  return { checkIn, checkOut: addDays(checkIn, LOOKAHEAD_NIGHTS) };
}
