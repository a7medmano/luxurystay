using LuxuryStay.Api.Domain;
using LuxuryStay.Api.Infrastructure;
using LuxuryStay.Api.Endpoints;

namespace LuxuryStay.Api.Contracts;

public static class Mapping
{
    public const string Currency = "USD";

    public static string BaseUrl(HttpRequest req) => $"{req.Scheme}://{req.Host}{req.PathBase}";

    public static PhotoDto Photo(HotelPhoto p, string baseUrl) =>
        new(baseUrl + p.Path, p.Credit, p.Page, p.License, p.Real);

    private static PhotoDto[] Photos(Hotel h, string baseUrl) =>
        h.Photos.OrderBy(p => p.Position).Select(p => Photo(p, baseUrl)).ToArray();

    private static string[] Amenities(Hotel h) =>
        h.Amenities.Select(a => a.AmenityCode).OrderBy(c => c).ToArray();

    public static HotelDto Summary(Hotel h, string baseUrl, decimal pricePerNight, int? roomsAvailable, bool available,
        int roomTypesAvailable) =>
        new(h.Slug, h.Slug, h.Name, h.Type, h.City, h.Area, h.Address, h.Country, h.Lat, h.Lon, h.Stars,
            h.Website, h.Phone, h.Email, h.Wikipedia, h.RoomCount, h.CheckIn, h.CheckOut, h.TimeZone,
            decimal.Round(pricePerNight, 0), Currency, Amenities(h), Photos(h, baseUrl), roomsAvailable, available,
            roomTypesAvailable);

    public static HotelDetailDto Detail(Hotel h, string baseUrl, decimal pricePerNight, int? roomsAvailable, bool available) =>
        new(h.Slug, h.Slug, h.Name, h.Type, h.City, h.Area, h.Address, h.Country, h.Lat, h.Lon, h.Stars,
            h.Website, h.Phone, h.Email, h.Wikipedia, h.RoomCount, h.CheckIn, h.CheckOut, h.TimeZone,
            h.Description, h.DescriptionUrl, decimal.Round(pricePerNight, 0), Currency, Amenities(h), Photos(h, baseUrl),
            h.RoomTypes.OrderBy(r => r.BaseRate).Select(RoomType).ToArray(), roomsAvailable, available);

    public static RoomTypeDto RoomType(RoomType r) =>
        new(r.Code, r.Name, r.Beds, r.SizeSqm, r.Sleeps, r.BaseRate, r.Perks, r.Refundable);

    public static BookingDto Booking(Booking b) => new(
        b.Reference, Holds.EffectiveStatus(b), b.Hotel.Slug, b.Hotel.Name, b.Hotel.City, b.RoomType.Name,
        b.CheckIn.ToString("yyyy-MM-dd"), b.CheckOut.ToString("yyyy-MM-dd"), b.Nights, b.Adults, b.Rooms,
        b.NightlyRate, b.Subtotal, b.Taxes, b.Total, b.GuestName, b.GuestEmail, b.GuestPhone, b.Notes,
        b.CreatedAt.ToString("O"), b.CancelledAt?.ToString("O"),
        b.HoldExpiresAt?.ToString("O"), BookingsEndpoints.HoldMinutes);
}
