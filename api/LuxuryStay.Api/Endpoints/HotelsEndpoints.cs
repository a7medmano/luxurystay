using System.Globalization;
using LuxuryStay.Api.Contracts;
using LuxuryStay.Api.Data;
using LuxuryStay.Api.Domain;
using Microsoft.EntityFrameworkCore;
using LuxuryStay.Api.Infrastructure;

namespace LuxuryStay.Api.Endpoints;

public static class HotelsEndpoints
{
    private const int MaxNights = 30;

    public static void MapHotelsEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api").WithTags("Hotels");

        g.MapGet("/hotels", SearchAsync)
            .WithName("SearchHotels")
            .WithSummary("Search hotels by city, price, stars, amenities and stay dates")
            .Produces<PagedResult<HotelDto>>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest);

        g.MapGet("/hotels/{id}", GetHotelAsync)
            .WithName("GetHotel")
            .WithSummary("One hotel with its room types, photos and amenities")
            .Produces<HotelDetailDto>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status404NotFound);

        g.MapGet("/hotels/{id}/rooms", RoomsAsync)
            .WithName("GetHotelRooms")
            .WithSummary("Room types with the nightly rate and stay total for the given dates")
            .Produces<RoomOfferDto[]>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound);

        g.MapGet("/hotels/{id}/availability", AvailabilityAsync)
            .WithName("GetHotelAvailability")
            .WithSummary("Rooms left and the nightly rate, for one date or a date range")
            .Produces<AvailabilityDto>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound);

        g.MapGet("/cities", CitiesAsync)
            .WithName("GetCities")
            .WithSummary("Cities that have hotels, with how many each holds")
            .Produces<CityDto[]>(StatusCodes.Status200OK);
    }

    private static async Task<IResult> SearchAsync(
        LuxuryStayDbContext db, HttpRequest req, CancellationToken ct,
        string? city = null, string? q = null, int? minStars = null, string? type = null, string? amenities = null,
        decimal? minPrice = null, decimal? maxPrice = null, string? checkIn = null, string? checkOut = null,
        int? adults = null, int? rooms = null, string? sort = null, int page = 1, int pageSize = 60)
    {
        var check = new Check();
        if (page < 1 || page > 100_000) check.Add("page", "Use a page from 1 to 100000.");
        if (pageSize < 1 || pageSize > 100) check.Add("pageSize", "Use a page size from 1 to 100.");
        if (minPrice is < 0 || maxPrice is < 0) check.Add("price", "Prices cannot be negative.");
        if (minPrice.HasValue && maxPrice.HasValue && minPrice > maxPrice) check.Add("price", "The minimum price is above the maximum.");

        var stay = ParseStay(check, checkIn, checkOut);
        var wantedRooms = rooms ?? 1;
        var wantedAdults = adults ?? 2;
        check.Range("rooms", wantedRooms, 1, 4).Range("adults", wantedAdults, 1, 12);
        if (!check.Ok) return Problems.Invalid(check.ToDictionary());

        var query = db.Hotels.AsNoTracking()
            .Include(h => h.Photos)
            .Include(h => h.Amenities)
            .Include(h => h.RoomTypes)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(city))
        {
            var c = city.Trim();
            query = query.Where(h => EF.Functions.ILike(h.City, c) || EF.Functions.ILike(h.CitySlug, c));
        }
        if (!string.IsNullOrWhiteSpace(q))
        {
            var term = $"%{q.Trim()}%";
            query = query.Where(h => EF.Functions.ILike(h.Name, term) || EF.Functions.ILike(h.Area, term));
        }
        if (!string.IsNullOrWhiteSpace(type))
        {
            var t = type.Trim();
            query = query.Where(h => EF.Functions.ILike(h.Type, t));
        }
        if (minStars is > 0) query = query.Where(h => (h.Stars ?? 0) >= minStars);

        var codes = (amenities ?? "")
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Distinct(StringComparer.OrdinalIgnoreCase).ToArray();
        if (codes.Length > 0)
            query = query.Where(h => h.Amenities.Count(a => codes.Contains(a.AmenityCode)) == codes.Length);

        var hotels = await query.ToListAsync(ct);

        var nightly = await NightlyAsync(db, stay, ct);
        var priced = hotels.Select(h =>
        {
            var offers = h.RoomTypes
                .Select(r => (Room: r, Stats: nightly.GetValueOrDefault(r.Id)))
                .Where(x => stay is null || (x.Stats.Nights == stay.Value.Nights && x.Stats.MinAvailable >= wantedRooms))
                .ToList();
            var best = offers.Count > 0 ? offers.Min(x => stay is null ? x.Room.BaseRate : x.Stats.MinRate) : 0m;
            var available = stay is null || offers.Count > 0;
            var left = offers.Count > 0 && stay is not null ? offers.Max(x => x.Stats.MinAvailable) : (int?)null;
            return (Hotel: h, Price: best, Available: available, Left: left, Types: offers.Count);
        }).ToList();

        var filtered = priced.Where(x => x.Price > 0
            && (minPrice is null || x.Price >= minPrice)
            && (maxPrice is null || x.Price <= maxPrice)).ToList();

        var ordered = (sort ?? "recommended").ToLowerInvariant() switch
        {
            "price-asc" or "price" => filtered.OrderBy(x => x.Price).ThenByDescending(x => x.Hotel.Stars ?? 0),
            "price-desc" => filtered.OrderByDescending(x => x.Price),
            "stars" => filtered.OrderByDescending(x => x.Hotel.Stars ?? 0).ThenBy(x => x.Price),
            "name" => filtered.OrderBy(x => x.Hotel.Name, StringComparer.OrdinalIgnoreCase),
            _ => filtered
                .OrderByDescending(x => (x.Hotel.Stars ?? 0) + (x.Hotel.Website is null ? 0 : 1))
                .ThenBy(x => x.Price),
        };

        var list = ordered.ToList();
        var total = list.Count;
        var skip = (long)(page - 1) * pageSize;
        var items = skip >= total ? new() : list.Skip((int)skip).Take(pageSize).ToList();
        var baseUrl = Mapping.BaseUrl(req);

        return Results.Ok(new PagedResult<HotelDto>(
            items.Select(x => Mapping.Summary(x.Hotel, baseUrl, x.Price, x.Left, x.Available, x.Types)).ToArray(),
            page, pageSize, total, (int)Math.Ceiling(total / (double)pageSize)));
    }

    private static async Task<IResult> GetHotelAsync(
        string id, LuxuryStayDbContext db, HttpRequest req, CancellationToken ct,
        string? checkIn = null, string? checkOut = null, int? rooms = null)
    {
        await Holds.SettleAsync(db, ct);
        var check = new Check();
        var stay = ParseStay(check, checkIn, checkOut);
        if (!check.Ok) return Problems.Invalid(check.ToDictionary());

        var hotel = await db.Hotels.AsNoTracking()
            .Include(h => h.Photos).Include(h => h.Amenities).Include(h => h.RoomTypes)
            .FirstOrDefaultAsync(h => h.Slug == id || h.OsmId == id, ct);
        if (hotel is null) return Problems.NotFound($"No hotel matches '{id}'.");

        var nightly = await NightlyAsync(db, stay, ct);
        var wantedRooms = rooms ?? 1;
        var offers = hotel.RoomTypes
            .Select(r => (Room: r, Stats: nightly.GetValueOrDefault(r.Id)))
            .Where(x => stay is null || (x.Stats.Nights == stay.Value.Nights && x.Stats.MinAvailable >= wantedRooms))
            .ToList();
        var price = offers.Count > 0 ? offers.Min(x => stay is null ? x.Room.BaseRate : x.Stats.MinRate) : 0m;
        var left = stay is not null && offers.Count > 0 ? offers.Max(x => x.Stats.MinAvailable) : (int?)null;

        return Results.Ok(Mapping.Detail(hotel, Mapping.BaseUrl(req), price, left, stay is null || offers.Count > 0));
    }

    private static async Task<IResult> RoomsAsync(
        string id, LuxuryStayDbContext db, CancellationToken ct,
        string? checkIn = null, string? checkOut = null, int? adults = null, int? rooms = null)
    {
        await Holds.SettleAsync(db, ct);
        var check = new Check();
        var wantedRooms = rooms ?? 1;
        check.Range("rooms", wantedRooms, 1, 4).Range("adults", adults ?? 2, 1, 12);
        var stay = ParseStay(check, checkIn, checkOut);
        if (!check.Ok) return Problems.Invalid(check.ToDictionary());

        var hotel = await db.Hotels.AsNoTracking().Include(h => h.RoomTypes)
            .FirstOrDefaultAsync(h => h.Slug == id || h.OsmId == id, ct);
        if (hotel is null) return Problems.NotFound($"No hotel matches '{id}'.");

        var nightly = await NightlyAsync(db, stay, ct);
        var nights = stay?.Nights ?? 1;

        var offers = hotel.RoomTypes.OrderBy(r => r.BaseRate).Select(r =>
        {
            var stats = nightly.GetValueOrDefault(r.Id);
            // Same numbers the booking engine charges: the per-night calendar, summed. A stay that
            // includes a weekend night therefore quotes the weekend price, not a flat base rate.
            var rate = stay is null ? r.BaseRate : stats.MinRate;
            var available = stay is null || (stats.Nights == nights && stats.MinAvailable >= wantedRooms);
            var subtotal = decimal.Round((stay is null ? rate * nights : stats.TotalRate) * wantedRooms, 2);
            var taxes = decimal.Round(subtotal * 0.12m, 2);
            return new RoomOfferDto(r.Code, r.Name, r.Beds, r.SizeSqm, r.Sleeps, r.Perks, r.Refundable,
                decimal.Round(rate, 0), subtotal, taxes, subtotal + taxes,
                stay is null ? r.Inventory : stats.MinAvailable, available);
        }).ToArray();

        return Results.Ok(offers);
    }

    private static async Task<IResult> AvailabilityAsync(
        string id, LuxuryStayDbContext db, CancellationToken ct,
        string? date = null, string? checkIn = null, string? checkOut = null)
    {
        await Holds.SettleAsync(db, ct);
        var hotel = await db.Hotels.AsNoTracking().Include(h => h.RoomTypes)
            .FirstOrDefaultAsync(h => h.Slug == id || h.OsmId == id, ct);
        if (hotel is null) return Problems.NotFound($"No hotel matches '{id}'.");

        var check = new Check();
        if (string.IsNullOrWhiteSpace(date) && string.IsNullOrWhiteSpace(checkIn) && string.IsNullOrWhiteSpace(checkOut))
        {
            check.Add("date", "Send date=YYYY-MM-DD, or both checkIn and checkOut.");
            return Problems.Invalid(check.ToDictionary());
        }

        Stay? stay;
        if (!string.IsNullOrWhiteSpace(date))
        {
            check.Date("date", date, out var single);
            if (!check.Ok) return Problems.Invalid(check.ToDictionary());
            stay = new Stay(single, single.AddDays(1));
        }
        else
        {
            stay = ParseStay(check, checkIn, checkOut);
            if (!check.Ok) return Problems.Invalid(check.ToDictionary());
        }

        var range = stay!.Value;
        var typeIds = hotel.RoomTypes.Select(r => r.Id).ToArray();
        var rows = await db.RoomAvailability.AsNoTracking()
            .Where(a => a.Date >= range.CheckIn && a.Date < range.CheckOut && typeIds.Contains(a.RoomTypeId))
            .OrderBy(a => a.Date)
            .ToListAsync(ct);

        var byRoom = rows.GroupBy(a => a.RoomTypeId).ToDictionary(g => g.Key, g => g.ToList());
        var rooms = hotel.RoomTypes.OrderBy(r => r.BaseRate).Select(r =>
        {
            var nights = byRoom.GetValueOrDefault(r.Id) ?? [];
            var available = nights.Count == range.Nights && nights.All(n => n.RoomsAvailable > 0);
            return new RoomAvailabilityDto(r.Code, r.Name, r.Inventory,
                nights.Select(n => new NightAvailabilityDto(n.Date.ToString("yyyy-MM-dd"), n.Rate, n.RoomsAvailable)).ToArray(),
                available);
        }).ToArray();

        return Results.Ok(new AvailabilityDto(hotel.Slug, range.CheckIn.ToString("yyyy-MM-dd"),
            range.CheckOut.ToString("yyyy-MM-dd"), range.Nights, 1, rooms));
    }

    private static async Task<IResult> CitiesAsync(LuxuryStayDbContext db, CancellationToken ct)
    {
        var cities = await db.Hotels.AsNoTracking()
            .GroupBy(h => new { h.City, h.CitySlug })
            .Select(g => new CityDto(g.Key.City, g.Key.CitySlug, g.Count(), g.Min(h => h.TimeZone) ?? "UTC"))
            .ToListAsync(ct);
        return Results.Ok(cities.OrderByDescending(c => c.HotelCount).ThenBy(c => c.Name).ToArray());
    }

    internal readonly record struct Stay(DateOnly CheckIn, DateOnly CheckOut)
    {
        public int Nights => CheckOut.DayNumber - CheckIn.DayNumber;
    }

    internal readonly record struct NightStats(int Nights, decimal MinRate, int MinAvailable, decimal TotalRate);

    /// <summary>Cheapest rate and fewest free rooms per room type across the stay.</summary>
    private static async Task<Dictionary<int, NightStats>> NightlyAsync(LuxuryStayDbContext db, Stay? stay, CancellationToken ct)
    {
        if (stay is null) return [];
        var range = stay.Value;
        var rows = await db.RoomAvailability.AsNoTracking()
            .Where(a => a.Date >= range.CheckIn && a.Date < range.CheckOut)
            .GroupBy(a => a.RoomTypeId)
            .Select(g => new { RoomTypeId = g.Key, Nights = g.Count(), MinRate = g.Min(a => a.Rate), MinAvailable = g.Min(a => a.RoomsAvailable), TotalRate = g.Sum(a => a.Rate) })
            .ToListAsync(ct);
        return rows.ToDictionary(r => r.RoomTypeId, r => new NightStats(r.Nights, r.MinRate, r.MinAvailable, r.TotalRate));
    }

    /// <summary>Reads the optional stay. Both dates or neither; today or later; at most 30 nights.</summary>
    internal static Stay? ParseStay(Check check, string? checkIn, string? checkOut)
    {
        var hasIn = !string.IsNullOrWhiteSpace(checkIn);
        var hasOut = !string.IsNullOrWhiteSpace(checkOut);
        if (!hasIn && !hasOut) return null;
        if (hasIn != hasOut)
        {
            check.Add("checkIn", "Send both check-in and check-out, or neither.");
            return null;
        }
        check.Date("checkIn", checkIn, out var from).Date("checkOut", checkOut, out var to);
        if (!check.Ok) return null;

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        if (from < today) check.Add("checkIn", "Check-in cannot be in the past.");
        if (to <= from) check.Add("checkOut", "Check-out must be after check-in.");
        else if (to.DayNumber - from.DayNumber > MaxNights) check.Add("checkOut", $"Stays are limited to {MaxNights} nights.");
        return check.Ok ? new Stay(from, to) : null;
    }

    internal static string Iso(this DateOnly d) => d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
}
