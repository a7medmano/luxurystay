namespace LuxuryStay.Api.Domain;

/// <summary>A property you can search, view and book. Seeded from OpenStreetMap data.</summary>
public class Hotel
{
    public int Id { get; set; }
    public string Slug { get; set; } = "";
    public string Name { get; set; } = "";
    public string Type { get; set; } = "Hotel";
    public string City { get; set; } = "";
    public string CitySlug { get; set; } = "";
    public string Area { get; set; } = "";
    public string Address { get; set; } = "";
    public string Country { get; set; } = "";
    public double Lat { get; set; }
    public double Lon { get; set; }
    public int? Stars { get; set; }
    public string? Website { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? Wikipedia { get; set; }
    public int? RoomCount { get; set; }
    public string? CheckIn { get; set; }
    public string? CheckOut { get; set; }
    public string TimeZone { get; set; } = "UTC";
    public string? Description { get; set; }
    public string? DescriptionUrl { get; set; }
    /// <summary>The OpenStreetMap element this row was seeded from, e.g. "N926929568".</summary>
    public string? OsmId { get; set; }

    public List<HotelPhoto> Photos { get; set; } = [];
    public List<HotelAmenity> Amenities { get; set; } = [];
    public List<RoomType> RoomTypes { get; set; } = [];
    public List<Booking> Bookings { get; set; } = [];
}

public class HotelPhoto
{
    public int Id { get; set; }
    public int HotelId { get; set; }
    public Hotel Hotel { get; set; } = null!;
    /// <summary>Path under the API's wwwroot, e.g. "/photos/R1060804.webp".</summary>
    public string Path { get; set; } = "";
    public string? Credit { get; set; }
    public string? Page { get; set; }
    public string? License { get; set; }
    /// <summary>True when the picture shows this hotel; false for a labelled illustrative shot.</summary>
    public bool Real { get; set; }
    public int Position { get; set; }
}

public class Amenity
{
    public string Code { get; set; } = "";
    public string Label { get; set; } = "";
    public List<HotelAmenity> Hotels { get; set; } = [];
}

public class HotelAmenity
{
    public int HotelId { get; set; }
    public Hotel Hotel { get; set; } = null!;
    public string AmenityCode { get; set; } = "";
    public Amenity Amenity { get; set; } = null!;
}

public class RoomType
{
    public int Id { get; set; }
    public int HotelId { get; set; }
    public Hotel Hotel { get; set; } = null!;
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public string Beds { get; set; } = "";
    public int SizeSqm { get; set; }
    public int Sleeps { get; set; }
    public decimal BaseRate { get; set; }
    public string[] Perks { get; set; } = [];
    public bool Refundable { get; set; }
    /// <summary>Rooms of this type the property holds, before per-date occupancy is applied.</summary>
    public int Inventory { get; set; }
    public List<RoomAvailability> Availability { get; set; } = [];
}

/// <summary>Rooms left of one room type on one night, and the rate charged that night.</summary>
public class RoomAvailability
{
    public int RoomTypeId { get; set; }
    public RoomType RoomType { get; set; } = null!;
    public DateOnly Date { get; set; }
    public int RoomsAvailable { get; set; }
    public decimal Rate { get; set; }
}

public class Booking
{
    public int Id { get; set; }
    public string Reference { get; set; } = "";
    public int HotelId { get; set; }
    public Hotel Hotel { get; set; } = null!;
    public int RoomTypeId { get; set; }
    public RoomType RoomType { get; set; } = null!;
    public string GuestName { get; set; } = "";
    public string GuestEmail { get; set; } = "";
    public string GuestPhone { get; set; } = "";
    public string? Notes { get; set; }
    /// <summary>Opaque token the browser keeps, so "my trips" works without an account.</summary>
    public string GuestToken { get; set; } = "";
    public DateOnly CheckIn { get; set; }
    public DateOnly CheckOut { get; set; }
    public int Nights { get; set; }
    public int Adults { get; set; }
    public int Rooms { get; set; }
    public decimal NightlyRate { get; set; }
    public decimal Subtotal { get; set; }
    public decimal Taxes { get; set; }
    public decimal Total { get; set; }
    public string Status { get; set; } = "confirmed";
    /// <summary>The address that made the reservation, so one caller cannot hold rooms in a loop.</summary>
    public string? ClientIp { get; set; }
    /// <summary>The signed identity the API issued for this visitor. The caps key on it.</summary>
    public string? VisitorId { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    /// <summary>When an unpaid hold releases its rooms. Null once the booking is paid or cancelled.</summary>
    public DateTimeOffset? HoldExpiresAt { get; set; }
    public DateTimeOffset? CancelledAt { get; set; }
}
