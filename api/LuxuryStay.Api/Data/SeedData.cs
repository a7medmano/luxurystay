using System.Text.Json;
using System.Text.Json.Serialization;
using LuxuryStay.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace LuxuryStay.Api.Data;

/// <summary>
/// Writes the sample catalogue once: 48 properties across eight cities, their photos,
/// four room types each with real per-night rates, and a per-date availability calendar
/// that covers 180 nights from the day the database is seeded.
/// </summary>
public static class SeedData
{
    private const int AvailabilityDays = 180;

    public static async Task SeedAsync(LuxuryStayDbContext db, ILogger logger, CancellationToken ct)
    {
        if (await db.Hotels.AnyAsync(ct))
        {
            await RefreshAvailabilityAsync(db, logger, ct);
            return;
        }

        var hotels = LoadSeed();
        logger.LogInformation("Seeding {Count} hotels", hotels.Count);

        var amenities = new[]
        {
            new Amenity { Code = "wifi", Label = "Wi-Fi" },
            new Amenity { Code = "pool", Label = "Pool" },
            new Amenity { Code = "parking", Label = "Parking" },
            new Amenity { Code = "breakfast", Label = "Breakfast" },
            new Amenity { Code = "ac", Label = "Air conditioning" },
        };
        db.Amenities.AddRange(amenities);

        foreach (var s in hotels)
        {
            var hotel = new Hotel
            {
                Slug = s.Slug, Name = s.Name, Type = s.Type, City = s.City, CitySlug = s.CitySlug,
                Area = s.Area ?? "", Address = s.Address ?? "", Country = s.Country ?? "",
                Lat = s.Lat, Lon = s.Lon, Stars = s.Stars, Website = s.Website, Phone = s.Phone,
                Email = s.Email, Wikipedia = s.Wikipedia, RoomCount = s.Rooms,
                CheckIn = s.CheckIn, CheckOut = s.CheckOut, TimeZone = s.Tz ?? "UTC",
                Description = s.Description, DescriptionUrl = s.DescriptionUrl, OsmId = s.OsmId,
            };
            var position = 0;
            foreach (var p in s.Photos)
            {
                hotel.Photos.Add(new HotelPhoto
                {
                    Path = "/photos/" + p.File, Credit = p.Credit, Page = p.Page, License = p.License,
                    Real = p.Real, Position = position++,
                });
            }
            foreach (var code in s.Amenities) hotel.Amenities.Add(new HotelAmenity { AmenityCode = code });
            foreach (var r in s.RoomTypes)
            {
                hotel.RoomTypes.Add(new RoomType
                {
                    Code = r.Code, Name = r.Name, Beds = r.Beds, SizeSqm = r.SizeSqm, Sleeps = r.Sleeps,
                    BaseRate = r.BaseRate, Perks = r.Perks, Refundable = r.Refundable, Inventory = r.Inventory,
                });
            }
            db.Hotels.Add(hotel);
        }

        await db.SaveChangesAsync(ct);
        await RefreshAvailabilityAsync(db, logger, ct);
        logger.LogInformation("Seed finished: {Hotels} hotels, {Rooms} room types", hotels.Count, hotels.Count * 4);
    }

    /// <summary>
    /// Fills the per-night calendar. A night's rate moves up at weekends, and the number of
    /// rooms left follows a fixed pattern per room type so the same database always shows the
    /// same availability. Nights that already hold bookings are left alone.
    /// </summary>
    private static async Task RefreshAvailabilityAsync(LuxuryStayDbContext db, ILogger logger, CancellationToken ct)
    {
        var inserted = await db.Database.ExecuteSqlRawAsync($"""
            INSERT INTO room_availability ("RoomTypeId", "Date", "RoomsAvailable", "Rate")
            SELECT rt."Id", d::date,
                   GREATEST(0, rt."Inventory"
                     - (ABS(hashtext(rt."Id"::text || d::date::text)) % (rt."Inventory" / 2 + 2))
                     - COALESCE(held."Rooms", 0)),
                   ROUND(rt."BaseRate" * (CASE WHEN EXTRACT(ISODOW FROM d) IN (5, 6) THEN 1.15 ELSE 1.00 END), 2)
            FROM room_types rt
            CROSS JOIN generate_series(CURRENT_DATE, CURRENT_DATE + INTERVAL '{AvailabilityDays} days', INTERVAL '1 day') d
            LEFT JOIN LATERAL (
                SELECT SUM(b."Rooms") AS "Rooms"
                FROM bookings b
                WHERE b."RoomTypeId" = rt."Id" AND b."Status" = 'confirmed'
                  AND d::date >= b."CheckIn" AND d::date < b."CheckOut"
            ) held ON true
            ON CONFLICT ("RoomTypeId", "Date") DO NOTHING
            """, ct);
        if (inserted > 0) logger.LogInformation("Wrote {Count} availability nights", inserted);
    }

    private static List<SeedHotel> LoadSeed()
    {
        var assembly = typeof(SeedData).Assembly;
        var name = assembly.GetManifestResourceNames().Single(n => n.EndsWith("seed-hotels.json", StringComparison.Ordinal));
        using var stream = assembly.GetManifestResourceStream(name)!;
        var options = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };
        return JsonSerializer.Deserialize<List<SeedHotel>>(stream, options) ?? [];
    }

    public sealed class SeedHotel
    {
        public string OsmId { get; set; } = "";
        public string Slug { get; set; } = "";
        public string Name { get; set; } = "";
        public string Type { get; set; } = "Hotel";
        public string City { get; set; } = "";
        public string CitySlug { get; set; } = "";
        public string? Area { get; set; }
        public string? Address { get; set; }
        public string? Country { get; set; }
        public double Lat { get; set; }
        public double Lon { get; set; }
        public int? Stars { get; set; }
        public string? Website { get; set; }
        public string? Phone { get; set; }
        public string? Email { get; set; }
        public string? Wikipedia { get; set; }
        public int? Rooms { get; set; }
        public string? CheckIn { get; set; }
        public string? CheckOut { get; set; }
        public string? Tz { get; set; }
        public string? Description { get; set; }
        public string? DescriptionUrl { get; set; }
        public List<string> Amenities { get; set; } = [];
        public List<SeedPhoto> Photos { get; set; } = [];
        public List<SeedRoom> RoomTypes { get; set; } = [];
    }

    public sealed class SeedPhoto
    {
        public string File { get; set; } = "";
        public string? Credit { get; set; }
        public string? Page { get; set; }
        public string? License { get; set; }
        public bool Real { get; set; }
    }

    public sealed class SeedRoom
    {
        public string Code { get; set; } = "";
        public string Name { get; set; } = "";
        public string Beds { get; set; } = "";
        public int SizeSqm { get; set; }
        public int Sleeps { get; set; }
        public decimal BaseRate { get; set; }
        public string[] Perks { get; set; } = [];
        public bool Refundable { get; set; }
        public int Inventory { get; set; }
    }
}
