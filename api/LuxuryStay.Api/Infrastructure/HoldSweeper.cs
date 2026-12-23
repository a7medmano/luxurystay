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
                await Holds.SettleAsync(db, stopping);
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
