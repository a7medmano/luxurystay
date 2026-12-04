import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HotelService, ROOM_TYPES } from './hotel.service';
import { Booking } from './models';

const bk = (ref: string): Booking => ({ ref, hotelId: 'N1', hotelName: 'Test Hotel', city: 'Paris', room: 'Standard Room', checkIn: '2026-06-10', checkOut: '2026-06-12', nights: 2, adults: 2, rooms: 1, total: 300, guest: 'A', email: 'a@b.co', createdAt: '2026-01-01' });

describe('HotelService', () => {
  let svc: HotelService;
  beforeEach(() => { localStorage.clear(); TestBed.configureTestingModule({ providers: [provideHttpClient()] }); svc = TestBed.inject(HotelService); });

  it('counts nights from stay dates', () => {
    expect(svc.nights('2026-06-10', '2026-06-13')).toBe(3);
    expect(svc.nights('2026-06-13', '2026-06-10')).toBe(0);
  });
  it('saves bookings newest first and reads them back', () => {
    svc.saveBooking(bk('A1')); svc.saveBooking(bk('B2'));
    expect(svc.bookings().map(b => b.ref)).toEqual(['B2', 'A1']);
  });
  it('cancels one booking by reference', () => {
    svc.saveBooking(bk('A1')); svc.saveBooking(bk('B2'));
    svc.cancelBooking('A1');
    expect(svc.bookings().map(b => b.ref)).toEqual(['B2']);
  });
  it('survives corrupt storage', () => {
    localStorage.setItem('ls_bookings', '{not json');
    expect(svc.bookings()).toEqual([]);
  });
  it('has four room types with rising price multipliers', () => {
    expect(ROOM_TYPES.length).toBe(4);
    const m = ROOM_TYPES.map(r => r.mult);
    expect(m).toEqual([...m].sort((a, b) => a - b));
  });
});
