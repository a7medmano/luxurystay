using LuxuryStay.Api.Data;
using LuxuryStay.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace LuxuryStay.Api.Infrastructure;

/// <summary>
/// A hold past its deadline is expired whether or not anything has swept it yet. A reader must never
/// be told a room is still held when it is not, so status is derived from the deadline on the way out,
/// and the rooms go back on the calendar before any query reads them.
/// </summary>
public static class Holds
{
    /// <summary>True when the row still says "held" but its window has closed.</summary>
    public static bool HasLapsed(Booking b) =>
        b.Status == "held" && b.HoldExpiresAt is { } deadline && deadline <= DateTimeOffset.UtcNow;

    /// <summary>The status a reader should see now, not the one the column happens to hold.</summary>
    public static string EffectiveStatus(Booking b) => HasLapsed(b) ? "expired" : b.Status;

    /// <summary>
    /// Release every hold whose window has closed: inventory first, then the row. Cheap when there is
    /// nothing to do, so endpoints call it before reading bookings or availability.
    /// </summary>
    public static async Task SettleAsync(LuxuryStayDbContext db, CancellationToken ct = default)
    {
        var now = DateTimeOffset.UtcNow;
        var lapsed = await db.Bookings
            .Where(b => b.Status == "held" && b.HoldExpiresAt != null && b.HoldExpiresAt <= now)
            .Include(b => b.RoomType)
            .Take(200)
            .ToListAsync(ct);
        if (lapsed.Count == 0) return;

        foreach (var booking in lapsed)
        {
            await db.Database.ExecuteSqlRawAsync(
                """
                UPDATE room_availability
                   SET "RoomsAvailable" = LEAST("RoomsAvailable" + {0}, {1})
                 WHERE "RoomTypeId" = {2} AND "Date" >= {3} AND "Date" < {4}
                """,
                [booking.Rooms, booking.RoomType.Inventory, booking.RoomTypeId, booking.CheckIn, booking.CheckOut], ct);
            booking.Status = "expired";
            booking.CancelledAt = now;
        }

        await db.SaveChangesAsync(ct);
    }
}
