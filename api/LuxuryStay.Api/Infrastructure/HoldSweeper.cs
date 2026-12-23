using LuxuryStay.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace LuxuryStay.Api.Infrastructure;

/// <summary>
/// An unpaid hold is not a reservation: after its window the rooms go back on the calendar. This runs
/// on a timer so inventory is released even when nobody is looking.
/// </summary>
public sealed class HoldSweeper(IServiceProvider services, ILogger<HoldSweeper> logger) : BackgroundService
{
    private static readonly TimeSpan Every = TimeSpan.FromMinutes(1);

    protected override async Task ExecuteAsync(CancellationToken stopping)
    {
        while (!stopping.IsCancellationRequested)
        {
            try
            {
                using var scope = services.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<LuxuryStayDbContext>();
                var now = DateTimeOffset.UtcNow;
                var expired = await db.Bookings
                    .Where(b => b.Status == "held" && b.HoldExpiresAt != null && b.HoldExpiresAt < now)
                    .Include(b => b.RoomType)
                    .Take(200)
                    .ToListAsync(stopping);

                foreach (var booking in expired)
                {
                    await db.Database.ExecuteSqlRawAsync(
                        """
                        UPDATE room_availability
                           SET "RoomsAvailable" = LEAST("RoomsAvailable" + {0}, {1})
                         WHERE "RoomTypeId" = {2} AND "Date" >= {3} AND "Date" < {4}
                        """,
                        [booking.Rooms, booking.RoomType.Inventory, booking.RoomTypeId, booking.CheckIn, booking.CheckOut]);
                    booking.Status = "expired";
                    booking.CancelledAt = now;
                }

                if (expired.Count > 0)
                {
                    await db.SaveChangesAsync(stopping);
                    logger.LogInformation("Released {Count} expired hold(s).", expired.Count);
                }
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogWarning(ex, "Hold sweep failed; will retry next minute.");
            }

            try { await Task.Delay(Every, stopping); }
            catch (OperationCanceledException) { break; }
        }
    }
}
