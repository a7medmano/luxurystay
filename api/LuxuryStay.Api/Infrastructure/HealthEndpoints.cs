namespace LuxuryStay.Api.Infrastructure;

/// <summary>
/// GET /health answers 200 with the storage line when the database answers, and 503 with
/// "storage":"unavailable" when it does not. /api/health is the same handler, kept because
/// two of these services already answered there.
/// </summary>
public static class HealthEndpoints
{
    public static void MapHealth(this IEndpointRouteBuilder app, string schema)
    {
        async Task<IResult> Check(IStorageProbe probe, ILoggerFactory loggers, HttpContext http, CancellationToken ct)
        {
            var status = await probe.CheckAsync(ct);
            if (!status.Ok)
            {
                loggers.CreateLogger("Health").LogWarning(
                    "Health check failed: storage {Reason} after {ElapsedMs} ms requestId={RequestId}",
                    status.Reason, status.ElapsedMs, http.TraceIdentifier);
            }

            var body = new Dictionary<string, object?>
            {
                ["status"] = status.Ok ? "ok" : "degraded",
                ["storage"] = status.Ok ? "postgres" : "unavailable",
                ["schema"] = schema,
                ["latencyMs"] = status.ElapsedMs,
            };
            if (!status.Ok) body["reason"] = status.Reason;

            return Results.Json(body, statusCode: status.Ok ? StatusCodes.Status200OK : StatusCodes.Status503ServiceUnavailable);
        }

        app.MapGet("/health", Check)
            .WithTags("Health")
            .WithSummary("Health: 200 when the database answers, 503 when it does not");
        app.MapGet("/api/health", Check)
            .WithTags("Health")
            .ExcludeFromDescription();
    }
}
