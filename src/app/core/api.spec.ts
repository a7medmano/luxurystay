import { describe, expect, it } from 'vitest';
import { ApiError, describeError, toBooking, toHotel, type HotelDto } from './api';

const dto: HotelDto = {
  id: 'h1', slug: 'h1', name: 'Hotel One', type: 'Hotel', city: 'Paris', area: '1er', address: '1 rue',
  country: 'France', lat: 48.85, lon: 2.34, stars: 5, website: 'https://example.com', timeZone: 'Europe/Paris',
  pricePerNight: 244, currency: 'USD', amenities: ['wifi', 'pool'],
  photos: [{ url: 'https://api/photos/a.webp', credit: 'Someone · CC BY 2.0', real: true }],
  roomsAvailable: 3, available: true,
  roomTypes: [{ id: 'std', name: 'Standard Room', beds: '1 queen bed', sizeSqm: 24, sleeps: 2, baseRate: 244, perks: ['Wi-Fi'], refundable: true }],
};

describe('toHotel', () => {
  it('keeps the fields the pages read', () => {
    const h = toHotel(dto);
    expect(h.id).toBe('h1');
    expect(h.name).toBe('Hotel One');
    expect(h.pricePerNight).toBe(244);
    expect(h.stars).toBe(5);
    expect(h.tz).toBe('Europe/Paris');
    expect(h.checkin).toBeUndefined();
  });

  it('turns amenity codes into the flags the cards use', () => {
    const h = toHotel(dto);
    expect([h.wifi, h.pool, h.parking, h.breakfast, h.ac]).toEqual([true, true, false, false, false]);
  });

  it('carries the photo and its credit through', () => {
    const h = toHotel(dto);
    expect(h.photos?.[0].url).toBe('https://api/photos/a.webp');
    expect(h.photos?.[0].real).toBe(true);
  });

  it('maps room types to the shape the detail page renders', () => {
    const r = toHotel(dto).roomTypes?.[0];
    expect(r?.id).toBe('std');
    expect(r?.size).toBe(24);
    expect(r?.rate).toBe(244);
  });
});

describe('toBooking', () => {
  it('maps the reference onto ref', () => {
    const b = toBooking({
      reference: 'LSABC123', status: 'confirmed', hotelId: 'h1', hotelName: 'Hotel One', city: 'Paris', room: 'Deluxe Room',
      checkIn: '2027-01-05', checkOut: '2027-01-08', nights: 3, adults: 2, rooms: 1,
      nightlyRate: 302, subtotal: 906, taxes: 108.72, total: 1014.72,
      guest: 'Ahmed Sobhi', email: 'a@example.com', phone: '+201113098718', createdAt: '2026-12-22T20:00:00Z',
    });
    expect(b.ref).toBe('LSABC123');
    expect(b.room).toBe('Deluxe Room');
    expect(b.nights).toBe(3);
    expect(b.total).toBe(1014.72);
  });
});

describe('describeError', () => {
  it('uses the problem detail the API sends', () => {
    expect(describeError(new ApiError('Those rooms were taken while this booking was being made.', 409)))
      .toBe('Those rooms were taken while this booking was being made.');
  });

  it('falls back to a plain sentence', () => {
    expect(describeError(new Error('boom'))).toBe('Something went wrong. Please try again.');
  });
});
