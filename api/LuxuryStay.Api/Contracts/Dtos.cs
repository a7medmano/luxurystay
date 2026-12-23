namespace LuxuryStay.Api.Contracts;

public record PhotoDto(string Url, string? Credit, string? Page, string? License, bool Real);

public record HotelDto(
    string Id, string Slug, string Name, string Type, string City, string Area, string Address, string Country,
    double Lat, double Lon, int? Stars, string? Website, string? Phone, string? Email, string? Wikipedia,
    int? Rooms, string? CheckIn, string? CheckOut, string TimeZone,
    decimal PricePerNight, string Currency, string[] Amenities, PhotoDto[] Photos, int? RoomsAvailable, bool Available,
    int RoomTypesAvailable);

public record RoomTypeDto(string Id, string Name, string Beds, int SizeSqm, int Sleeps, decimal BaseRate, string[] Perks, bool Refundable);

public record HotelDetailDto(
    string Id, string Slug, string Name, string Type, string City, string Area, string Address, string Country,
    double Lat, double Lon, int? Stars, string? Website, string? Phone, string? Email, string? Wikipedia,
    int? Rooms, string? CheckIn, string? CheckOut, string TimeZone, string? Description, string? DescriptionUrl,
    decimal PricePerNight, string Currency, string[] Amenities, PhotoDto[] Photos,
    RoomTypeDto[] RoomTypes, int? RoomsAvailable, bool Available);

public record RoomOfferDto(
    string Id, string Name, string Beds, int SizeSqm, int Sleeps, string[] Perks, bool Refundable,
    decimal NightlyRate, decimal Subtotal, decimal Taxes, decimal Total, int RoomsAvailable, bool Available);

public record NightAvailabilityDto(string Date, decimal Rate, int RoomsAvailable);

public record RoomAvailabilityDto(string RoomTypeId, string Name, int Inventory, NightAvailabilityDto[] Nights, bool Available);

public record AvailabilityDto(string HotelId, string CheckIn, string CheckOut, int Nights, int RoomsWanted, RoomAvailabilityDto[] RoomTypes);

public record CityDto(string Name, string Slug, int HotelCount, string TimeZone);

public record BookingDto(
    string Reference, string Status, string HotelId, string HotelName, string City, string Room,
    string CheckIn, string CheckOut, int Nights, int Adults, int Rooms,
    decimal NightlyRate, decimal Subtotal, decimal Taxes, decimal Total,
    string Guest, string Email, string Phone, string? Notes, string CreatedAt, string? CancelledAt,
    // A reservation is a hold until it is paid: the guest is told when the rooms go back.
    string? HoldExpiresAt, int HoldMinutes);

public record PagedResult<T>(T[] Items, int Page, int PageSize, int Total, int TotalPages);

public record CreateBookingRequest(
    string HotelId, string RoomType, string CheckIn, string CheckOut, int Adults, int Rooms,
    string GuestName, string GuestEmail, string GuestPhone, string? Notes);

public record HealthDto(string Status, string Database, int Hotels, string Schema);
