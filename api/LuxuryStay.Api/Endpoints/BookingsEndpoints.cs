using System.Security.Cryptography;
using LuxuryStay.Api.Contracts;
using LuxuryStay.Api.Data;
using LuxuryStay.Api.Domain;
using LuxuryStay.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace LuxuryStay.Api.Endpoints;

public static class BookingsEndpoints
{
    private const decimal TaxRate = 0.12m;
    private const string Alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    public const string GuestTokenHeader = "X-Guest-Token";
    /// <summary>How long an unpaid hold keeps its rooms before the sweeper releases them.</summary>
    public const int HoldMinutes = 30;

    public static void MapBookingsEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/bookings").WithTags("Bookings");

        g.MapPost("/", CreateAsync)
            .RequireRateLimiting("bookings")
            .WithName("CreateBooking")
            .WithSummary("Hold rooms for a stay and return the reservation")
            .Produces<BookingDto>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        g.MapGet("/", ListAsync)
            .WithName("ListBookings")
            .WithSummary("Reservations made from this browser, newest first")
            .Produces<BookingDto[]>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest);

        g.MapGet("/{reference}", GetAsync)
            .WithName("GetBooking")
            .WithSummary("One reservation by its reference")
            .Produces<BookingDto>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status404NotFound);

        g.MapPost("/{reference}/cancel", CancelAsync)
            .RequireRateLimiting("bookings")
            .WithName("CancelBooking")
            .WithSummary("Cancel a reservation and release its rooms")
            .Produces<BookingDto>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        g.MapDelete("/{reference}", CancelAsync)
            .RequireRateLimiting("bookings")
            .WithName("DeleteBooking")
            .WithSummary("Cancel a reservation and release its rooms")
            .Produces<BookingDto>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);
    }

    private static async Task<IResult> CreateAsync(
        CreateBookingRequest body, LuxuryStayDbContext db, HttpRequest req, HttpContext http, CancellationToken ct)
    {
        var check = new Check();
        check.Required("hotelId", body.HotelId, 1, 120)
             .Required("roomType", body.RoomType, 1, 20)
             .Required("guestName", body.GuestName, 3, 120)
             .Email("guestEmail", body.GuestEmail)
             .Phone("guestPhone", body.GuestPhone)
             .Range("adults", body.Adults, 1, 12)
             .Range("rooms", body.Rooms, 1, 4);
        if (body.Notes is { Length: > 1000 }) check.Add("notes", "Use at most 1000 characters.");

        var stay = HotelsEndpoints.ParseStay(check, body.CheckIn, body.CheckOut);
        // Ownership stays with the guest's own token when they send one (that is what the deployed
        // front end keeps and echoes back), and falls back to the identity the API issued. The caps
        // below never key on this - they key on the signed identity, which the caller cannot choose.
        var identity = http.VisitorId();
        var token = GuestToken(req) ?? identity;
        if (!check.Ok) return Problems.Invalid(check.ToDictionary());

        // A reservation takes real rooms off the calendar, so a caller cannot hold them in a loop:
        // three new reservations an hour from one guest token, and five from one address.
        var since = DateTimeOffset.UtcNow.AddHours(-1);
        var ip = req.HttpContext.Connection.RemoteIpAddress?.ToString();
        if (await db.Bookings.CountAsync(b => b.VisitorId == identity && b.CreatedAt >= since, ct) >= 3)
            return Problems.TooMany("This browser has already made three reservations in the last hour. Wait a little before holding more rooms.");
        if (ip is not null && await db.Bookings.CountAsync(b => b.ClientIp == ip && b.CreatedAt >= since, ct) >= 5)
            return Problems.TooMany("Too many reservations from this address in the last hour. Try again later.");

        // Holding rooms indefinitely is not a booking: two open reservations per guest is the cap.
        var openHolds = await db.Bookings.CountAsync(b => b.VisitorId == identity && (b.Status == "held" || b.Status == "confirmed")
            && b.CheckIn > DateOnly.FromDateTime(DateTime.UtcNow), ct);
        if (openHolds >= 2)
            return Problems.Conflict("This browser already holds two upcoming reservations. Cancel one before holding more rooms.");

        var hotel = await db.Hotels.Include(h => h.RoomTypes)
            .FirstOrDefaultAsync(h => h.Slug == body.HotelId || h.OsmId == body.HotelId, ct);
        if (hotel is null) return Problems.NotFound($"No hotel matches '{body.HotelId}'.");

        var room = hotel.RoomTypes.FirstOrDefault(r => r.Code == body.RoomType);
        if (room is null) return Problems.NotFound($"This hotel has no room type '{body.RoomType}'.");

        if (room.Sleeps * body.Rooms < body.Adults)
            return Problems.Invalid("rooms", $"{room.Name} sleeps {room.Sleeps}; book more rooms or a larger room type.");

        var range = stay!.Value;
        var nights = range.Nights;
        var dates = Enumerable.Range(0, nights).Select(i => range.CheckIn.AddDays(i)).ToList();

        await using var tx = await db.Database.BeginTransactionAsync(ct);

        var taken = await db.RoomAvailability.AsNoTracking()
            .Where(a => a.RoomTypeId == room.Id && dates.Contains(a.Date))
            .ToListAsync(ct);
        var missing = dates.Where(d => taken.All(t => t.Date != d)).ToList();
        var shortRows = taken.Where(t => t.RoomsAvailable < body.Rooms).ToList();
        var short_ = shortRows.Select(t => t.Date).ToList();
        var stillFree = shortRows.Count > 0 ? shortRows.Min(t => t.RoomsAvailable) : 0;
        if (missing.Count > 0 || short_.Count > 0)
        {
            await tx.RollbackAsync(ct);
            return Problems.Conflict(
                short_.Count > 0
                    ? $"Only some nights still have {stillFree} {room.Name} available; you asked for {body.Rooms}."
                    : "This room type has no calendar for those dates. Try dates within the next six months.",
                new Dictionary<string, object?>
                {
                    ["unavailableDates"] = short_.Select(d => d.ToString("yyyy-MM-dd")).ToArray(),
                    ["unscheduledDates"] = missing.Select(d => d.ToString("yyyy-MM-dd")).ToArray(),
                });
        }

        // One conditional update per night: a second guest cannot take the same rooms.
        var held = await db.RoomAvailability
            .Where(a => a.RoomTypeId == room.Id && dates.Contains(a.Date) && a.RoomsAvailable >= body.Rooms)
            .ExecuteUpdateAsync(s => s.SetProperty(a => a.RoomsAvailable, a => a.RoomsAvailable - body.Rooms), ct);
        if (held != nights)
        {
            await tx.RollbackAsync(ct);
            return Problems.Conflict("Those rooms were taken while this booking was being made. Try again.");
        }

        var subtotal = decimal.Round(taken.Sum(t => t.Rate) * body.Rooms, 2);
        var taxes = decimal.Round(subtotal * TaxRate, 2);
        var booking = new Booking
        {
            Reference = await NewReferenceAsync(db, ct),
            HotelId = hotel.Id,
            RoomTypeId = room.Id,
            GuestName = body.GuestName.Trim(),
            GuestEmail = body.GuestEmail.Trim(),
            GuestPhone = body.GuestPhone.Trim(),
            Notes = string.IsNullOrWhiteSpace(body.Notes) ? null : body.Notes.Trim(),
            GuestToken = token!,
            CheckIn = range.CheckIn,
            CheckOut = range.CheckOut,
            Nights = nights,
            Adults = body.Adults,
            Rooms = body.Rooms,
            NightlyRate = decimal.Round(subtotal / (nights * body.Rooms), 2),
            Subtotal = subtotal,
            Taxes = taxes,
            Total = subtotal + taxes,
            Status = "held",
            HoldExpiresAt = DateTimeOffset.UtcNow.AddMinutes(HoldMinutes),
            ClientIp = ip,
            VisitorId = identity,
            CreatedAt = DateTimeOffset.UtcNow,
        };
        db.Bookings.Add(booking);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        booking.Hotel = hotel;
        booking.RoomType = room;
        return Results.Created($"/api/bookings/{booking.Reference}", Mapping.Booking(booking));
    }

    private static async Task<IResult> ListAsync(LuxuryStayDbContext db, HttpRequest req, HttpContext http, CancellationToken ct)
    {
        await Holds.SettleAsync(db, ct);
        var token = GuestToken(req) ?? http.VisitorId();
        var bookings = await db.Bookings.AsNoTracking()
            .Include(b => b.Hotel).Include(b => b.RoomType)
            .Where(b => b.GuestToken == token)
            .OrderByDescending(b => b.CreatedAt)
            .ToListAsync(ct);
        return Results.Ok(bookings.Select(Mapping.Booking).ToArray());
    }

    private static async Task<IResult> GetAsync(
        string reference, LuxuryStayDbContext db, HttpRequest req, HttpContext http, CancellationToken ct)
    {
        // A reference is short and guessable, so it identifies a reservation but never
        // authorises access to it: the guest token that created it is required too, and
        // a wrong token answers exactly like an unknown reference.
        await Holds.SettleAsync(db, ct);
        var token = GuestToken(req) ?? http.VisitorId();
        var wanted = reference.ToUpperInvariant();
        var booking = await db.Bookings.AsNoTracking()
            .Include(b => b.Hotel).Include(b => b.RoomType)
            .FirstOrDefaultAsync(b => b.Reference == wanted && b.GuestToken == token, ct);
        return booking is null
            ? Problems.NotFound($"No reservation matches '{reference}'.")
            : Results.Ok(Mapping.Booking(booking));
    }

    private static async Task<IResult> CancelAsync(
        string reference, LuxuryStayDbContext db, HttpRequest req, HttpContext http, CancellationToken ct)
    {
        // Same rule as reading: only the browser that made the reservation (it holds the
        // guest token) can cancel it, and an unknown reference and a foreign one answer
        // identically so references cannot be probed.
        var token = GuestToken(req) ?? http.VisitorId();
        var wanted = reference.ToUpperInvariant();
        var booking = await db.Bookings
            .Include(b => b.Hotel).Include(b => b.RoomType)
            .FirstOrDefaultAsync(b => b.Reference == wanted && b.GuestToken == token, ct);
        if (booking is null) return Problems.NotFound($"No reservation matches '{reference}'.");
        if (booking.Status is "cancelled" or "expired") return Problems.Conflict("This reservation is no longer active.");
        if (booking.CheckIn <= DateOnly.FromDateTime(DateTime.UtcNow))
            return Problems.Conflict("This stay has already started, so it cannot be cancelled here.");

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlRawAsync("""
            UPDATE room_availability
               SET "RoomsAvailable" = LEAST("RoomsAvailable" + {0}, {1})
             WHERE "RoomTypeId" = {2} AND "Date" >= {3} AND "Date" < {4}
            """, [booking.Rooms, booking.RoomType.Inventory, booking.RoomTypeId, booking.CheckIn, booking.CheckOut], ct);

        booking.Status = "cancelled";
        booking.CancelledAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        return Results.Ok(Mapping.Booking(booking));
    }

    private static async Task<string> NewReferenceAsync(LuxuryStayDbContext db, CancellationToken ct)
    {
        for (var attempt = 0; attempt < 12; attempt++)
        {
            var suffix = new string(Enumerable.Range(0, 6)
                .Select(_ => Alphabet[RandomNumberGenerator.GetInt32(Alphabet.Length)]).ToArray());
            var reference = "LS" + suffix;
            if (!await db.Bookings.AnyAsync(b => b.Reference == reference, ct)) return reference;
        }
        throw new InvalidOperationException("Could not allocate a booking reference.");
    }

    private static string? GuestToken(HttpRequest req)
    {
        var token = req.Headers[GuestTokenHeader].ToString().Trim();
        return token.Length is >= 8 and <= 64 && token.All(c => char.IsLetterOrDigit(c) || c is '-' or '_')
            ? token
            : null;
    }
}
