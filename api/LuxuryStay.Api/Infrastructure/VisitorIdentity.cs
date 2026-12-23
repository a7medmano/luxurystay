using System.Security.Cryptography;
using System.Text;

namespace LuxuryStay.Api.Infrastructure;

/// <summary>
/// The site has no accounts, so the server issues the identity itself: a random id plus an HMAC the
/// caller cannot forge. Anything the browser invents is refused, which is what a rate limit or an
/// ownership check needs to key on.
/// </summary>
public static class VisitorIdentity
{
    public const string CookieName = "ls_visitor";
    private const string ItemKey = "visitor.id";
    private static byte[]? key;

    public static void Configure(IConfiguration config, ILogger logger)
    {
        var secret = Environment.GetEnvironmentVariable("VISITOR_KEY") ?? config["Visitor:Key"];
        if (string.IsNullOrWhiteSpace(secret))
        {
            secret = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
            logger.LogWarning("VISITOR_KEY is not set; visitor identities will not survive a restart.");
        }
        key = Encoding.UTF8.GetBytes(secret);
    }

    public static WebApplication UseVisitorIdentity(this WebApplication app)
    {
        app.Use(async (ctx, next) =>
        {
            var id = Read(ctx);
            if (id is null)
            {
                id = Convert.ToHexString(RandomNumberGenerator.GetBytes(16)).ToLowerInvariant();
                ctx.Response.Cookies.Append(CookieName, Sign(id), new CookieOptions
                {
                    HttpOnly = true,
                    Secure = ctx.Request.IsHttps,
                    SameSite = SameSiteMode.Lax,
                    Path = "/",
                    MaxAge = TimeSpan.FromDays(30),
                });
            }
            ctx.Items[ItemKey] = id;
            await next();
        });
        return app;
    }

    /// <summary>The verified identity for this request. Never null once the middleware has run.</summary>
    public static string VisitorId(this HttpContext ctx) =>
        ctx.Items[ItemKey] as string ?? throw new InvalidOperationException("Visitor identity middleware did not run.");

    private static string? Read(HttpContext ctx)
    {
        if (!ctx.Request.Cookies.TryGetValue(CookieName, out var raw) || string.IsNullOrEmpty(raw)) return null;
        var dot = raw.LastIndexOf('.');
        if (dot <= 0 || dot == raw.Length - 1) return null;
        var id = raw[..dot];
        var sig = raw[(dot + 1)..];
        return CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(Sign(id)), Encoding.UTF8.GetBytes(sig)) ? id : null;
    }

    private static string Sign(string id)
    {
        using var hmac = new HMACSHA256(key!);
        var mac = hmac.ComputeHash(Encoding.UTF8.GetBytes(id));
        return id + "." + Convert.ToHexString(mac).ToLowerInvariant();
    }
}
