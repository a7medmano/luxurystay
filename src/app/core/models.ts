export interface Hotel {
  id: string; name: string; type: string; city: string; area: string; address: string;
  country: string; lat: number; lon: number; stars: number | null; website?: string; phone?: string;
  email?: string; wikipedia?: string; rooms?: number; checkin?: string; checkout?: string;
  pricePerNight: number; tz?: string; wifi?: boolean; pool?: boolean; parking?: boolean; breakfast?: boolean; ac?: boolean;
}
export interface SearchParams { city: string; checkIn: string; checkOut: string; adults: number; rooms: number; }
export interface RoomType { id: string; name: string; beds: string; size: number; sleeps: number; mult: number; perks: string[]; refundable: boolean; }
export interface Booking {
  ref: string; hotelId: string; hotelName: string; city: string; room: string; checkIn: string; checkOut: string;
  nights: number; adults: number; rooms: number; total: number; guest: string; email: string; createdAt: string;
}
