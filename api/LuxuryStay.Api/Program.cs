using System.Text.Json.Serialization;
using LuxuryStay.Api.Contracts;
using System.Threading.RateLimiting;
using LuxuryStay.Api.Data;
using LuxuryStay.Api.Endpoints;
using LuxuryStay.Api.Infrastructure;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

if (Environment.GetEnvironmentVariable("PORT") is { Length: > 0 } port)
    builder.WebHost.UseUrls($"http://0.0.0.0:{port}");

var schema = Database.Schema(builder.Configuration);
var connectionString = Database.ConnectionString(builder.Configuration, schema);

builder.Services.AddDbContext<LuxuryStayDbContext>(o => o.UseNpgsql(connectionString, npg =>
{
    npg.MigrationsHistoryTable("__EFMigrationsHistory", schema);
}));
builder.Services.ConfigureHttpJsonOptions(o =>
{
    o.SerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull;
});
builder.Services.AddProblemDetails(options =>
{
    options.CustomizeProblemDetails = ctx =>
    {
        ctx.ProblemDetails.Extensions["traceId"] = ctx.HttpContext.TraceIdentifier;
        ctx.ProblemDetails.Instance = ctx.HttpContext.Request.Path;
    };
});
builder.Services.AddSingleton<IStorageProbe>(_ => new NpgsqlStorageProbe(connectionString));
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new()
    {
        Title = "LuxuryStay API",
        Version = "v1",
        Description = "Hotels, per-night availability and reservations for the LuxuryStay Angular app.",
    });
});

var origins = (Environment.GetEnvironmentVariable("CORS_ORIGINS")
               ?? builder.Configuration["Cors:Origins"]
               ?? "http://localhost:4200")
    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p
    .WithOrigins(origins)
    .AllowAnyHeader()
    .AllowAnyMethod()
    .AllowCredentials()
    .WithExposedHeaders("Location")));

// The server issues and signs the visitor identity; nothing the browser invents is trusted.
VisitorIdentity.Configure(builder.Configuration, LoggerFactory.Create(b => b.AddConsole()).CreateLogger("VisitorIdentity"));

// A booking is a hold on real rooms, so it is the most expensive write in any of these apps. Five
// attempts a minute from one caller is more than a person needs and far less than a script wants;
// a refusal carries Retry-After and the same problem document as every other failure.
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = async (context, cancellationToken) =>
    {
        if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
            context.HttpContext.Response.Headers.RetryAfter =
                ((int)Math.Ceiling(retryAfter.TotalSeconds)).ToString(System.Globalization.CultureInfo.InvariantCulture);
        await ErrorHandling.WriteProblem(context.HttpContext, StatusCodes.Status429TooManyRequests,
            "Too many booking requests", "Too many booking requests from this address. Wait a moment and try again.");
    };
    options.AddPolicy("bookings", context => RateLimitPartition.GetFixedWindowLimiter(
        CallerAddress.Of(context), _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 5,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0
        }));
});
builder.Services.AddHostedService<HoldSweeper>();

var app = builder.Build();

// First: every request gets an id, and every answer says what it was.
app.UseRequestId();

// Response headers every browser should see on every answer. These APIs return JSON, so the content
// policy can be strict; Swagger UI is exempt because it needs its own scripts.
app.Use(async (ctx, next) =>
{
    var h = ctx.Response.Headers;
    h["X-Content-Type-Options"] = "nosniff";
    h["Referrer-Policy"] = "no-referrer";
    h["X-Frame-Options"] = "DENY";
    h["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";
    if (!ctx.Request.Path.StartsWithSegments("/swagger"))
        h["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
    await next();
});


// HEAD behaves like GET, and a control character in the path or query is a 400, not a crash.
app.UseVisitorIdentity();
app.UseRequestGuards();
app.UseRouting();

app.UseForwardedHeaders(new ForwardedHeadersOptions
{
    ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto,
});
app.UseExceptionHandler();
app.UseStatusCodePages();
app.UseCors();
app.UseRateLimiter();
app.UseStaticFiles();
// The OpenAPI document describes every endpoint and schema, so production does not serve
// it: set ALLOW_SWAGGER=true (or run in Development) when you need it.
var serveSwagger = app.Environment.IsDevelopment()
    || string.Equals(Environment.GetEnvironmentVariable("ALLOW_SWAGGER"), "true", StringComparison.OrdinalIgnoreCase);
if (serveSwagger)
{
    app.UseSwagger();
    app.UseSwaggerUI(c =>
    {
        c.SwaggerEndpoint("/swagger/v1/swagger.json", "LuxuryStay API v1");
        c.DocumentTitle = "LuxuryStay API";
    });
}

app.MapHotelsEndpoints();
app.MapBookingsEndpoints();

// /health and /api/health both ask the database, so a monitor sees a 503 when storage is gone.
app.MapHealth(schema);

app.MapGet("/", () => Results.Ok(new { name = "LuxuryStay API", status = "up" }));

// Unknown routes answer with a problem document, but a *known* route with the wrong method
// must keep answering 405 with Allow: a catch-all endpoint shadows the method check, so the
// 404 is written by middleware after routing instead of by a fallback endpoint.
app.Use(async (ctx, next) =>
{
    await next();
    if (ctx.Response.StatusCode == StatusCodes.Status404NotFound && !ctx.Response.HasStarted && ctx.GetEndpoint() is null)
    {
        // Written directly: WriteAsJsonAsync overwrites the content type with application/json,
        // and a problem document has to say application/problem+json.
        ctx.Response.ContentType = "application/problem+json";
        await ctx.Response.WriteAsync(System.Text.Json.JsonSerializer.Serialize(new
        {
            type = "https://tools.ietf.org/html/rfc9110#section-15.5.5",
            title = "Not found",
            status = StatusCodes.Status404NotFound,
            detail = $"No endpoint matches {ctx.Request.Method} {ctx.Request.Path}.",
            instance = ctx.Request.Path.Value,
            traceId = ctx.TraceIdentifier
        }));
    }
});

await using (var scope = app.Services.CreateAsyncScope())
{
    var db = scope.ServiceProvider.GetRequiredService<LuxuryStayDbContext>();
    var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("Startup");
    var migrate = !string.Equals(Environment.GetEnvironmentVariable("MIGRATE_ON_STARTUP"), "false", StringComparison.OrdinalIgnoreCase);
    if (migrate)
    {
        for (var attempt = 1; ; attempt++)
        {
            try
            {
                await Database.InitializeAsync(db, schema, logger, CancellationToken.None);
                break;
            }
            catch (Exception ex) when (attempt < 6)
            {
                logger.LogWarning(ex, "Database not ready (attempt {Attempt}); retrying in 3s", attempt);
                await Task.Delay(TimeSpan.FromSeconds(3));
            }
        }
    }
    logger.LogInformation("LuxuryStay API ready. Schema {Schema}", schema);
}

app.Run();
