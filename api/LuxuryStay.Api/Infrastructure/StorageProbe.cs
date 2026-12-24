using System.Diagnostics;
using Npgsql;

namespace LuxuryStay.Api.Infrastructure;

/// <summary>What the database said when the health check asked.</summary>
/// <param name="Ok">True only when a real query came back.</param>
/// <param name="Reason">A fixed category, never the exception message: the endpoint is public and a
/// connection failure can name the host.</param>
/// <param name="ElapsedMs">How long the question took, so a slow database looks slow.</param>
public sealed record StorageStatus(bool Ok, string? Reason, long ElapsedMs);

public interface IStorageProbe
{
    Task<StorageStatus> CheckAsync(CancellationToken ct);
}

/// <summary>
/// Asks the database one question with a deadline, so a health check can tell "awake" from "broken".
/// A check that only returns 200 is the same green badge over a hole as an audit that cannot fail.
/// </summary>
public sealed class NpgsqlStorageProbe(string connectionString, TimeSpan? deadline = null) : IStorageProbe
{
    private static readonly TimeSpan DefaultDeadline = TimeSpan.FromSeconds(3);

    public async Task<StorageStatus> CheckAsync(CancellationToken ct)
    {
        var clock = Stopwatch.StartNew();
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeout.CancelAfter(deadline ?? DefaultDeadline);
        try
        {
            await using var connection = new NpgsqlConnection(connectionString);
            await connection.OpenAsync(timeout.Token);
            await using var command = new NpgsqlCommand("SELECT 1", connection) { CommandTimeout = 3 };
            await command.ExecuteScalarAsync(timeout.Token);
            return new StorageStatus(true, null, clock.ElapsedMilliseconds);
        }
        catch (Exception ex)
        {
            // Never rethrown: a health check that throws is a 500 the monitor cannot read.
            return new StorageStatus(false, Classify(ex), clock.ElapsedMilliseconds);
        }
    }

    private static string Classify(Exception ex) => ex switch
    {
        OperationCanceledException => "timeout",
        NpgsqlException => "connection failed",
        _ => "unexpected error",
    };
}
