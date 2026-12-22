export interface Photo { url: string; credit?: string; page?: string; license?: string; real: boolean; }

export interface Hotel {
  id: string; name: string; type: string; city: string; area: string; address: string;
  country: string; lat: number; lon: number; stars: number | null; website?: string; phone?: string;
  email?: string; wikipedia?: string; rooms?: number; checkin?: string; checkout?: string;
  pricePerNight: number; currency?: string; tz?: string;
  wifi?: boolean; pool?: boolean; parking?: boolean; breakfast?: boolean; ac?: boolean;
  amenities?: string[]; photos?: Photo[]; roomsAvailable?: number | null; available?: boolean;
  description?: string; descriptionUrl?: string; roomTypes?: RoomType[];
}
export interface SearchParams { city: string; checkIn: string; checkOut: string; adults: number; rooms: number; }
export interface RoomType { id: string; name: string; beds: string; size: number; sleeps: number; mult: number; perks: string[]; refundable: boolean; rate?: number; }
export interface RoomOffer {
  id: string; name: string; beds: string; size: number; sleeps: number; perks: string[];
  refundable: boolean; nightly: number; subtotal: number; taxes: number; total: number;
  available: boolean; roomsAvailable: number;
}
export interface Booking {
  ref: string; hotelId: string; hotelName: string; city: string; room: string; checkIn: string; checkOut: string;
  nights: number; adults: number; rooms: number; total: number; guest: string; email: string; createdAt: string;
  status?: string;
}
