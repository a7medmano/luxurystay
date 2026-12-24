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
    private const string VerifiedKey = "visitor.verified";
    private static byte[]? key;

    public static void Configure(IConfiguration config, ILogger logger)
    {
        var secret = Environment.GetEnvironmentVariable("VISITOR_KEY") ?? config["Visitor:Key"];
        if (string.IsNullOrWhiteSpace(secret))
        {
            // Nothing new to configure: derive the signing key from the database URL, which is
            // already a secret in this environment and does not change between deploys, so a
            // guest keeps their reservations across a restart.
            var seed = Environment.GetEnvironmentVariable("DATABASE_URL") ?? config.GetConnectionString("Default");
            if (!string.IsNullOrWhiteSpace(seed))
            {
                secret = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes("luxurystay.visitor:" + seed)));
            }
            else
            {
                secret = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
                logger.LogWarning("No VISITOR_KEY and no database URL; visitor identities will not survive a restart.");
            }
        }
        key = Encoding.UTF8.GetBytes(secret);
    }

    public static WebApplication UseVisitorIdentity(this WebApplication app)
    {
        app.Use(async (ctx, next) =>
        {
            var id = Read(ctx);
            // Whether the caller presented a signed identity, or the server is issuing one now. The
            // rate limit may only count an identity the caller carries; a freshly minted one belongs
            // to this request alone and would give every anonymous call its own allowance.
            ctx.Items[VerifiedKey] = id is not null;
            if (id is null)
            {
                id = Convert.ToHexString(RandomNumberGenerator.GetBytes(16)).ToLowerInvariant();
                // The front end lives on another site, so the cookie has to be cross-site. Behind the
                // proxy the request looks like plain HTTP to this middleware, so the check is on the
                // host rather than on the scheme.
                var secure = ctx.Request.IsHttps || !ctx.Request.Host.Host.Contains("localhost", StringComparison.OrdinalIgnoreCase);
                ctx.Response.Cookies.Append(CookieName, Sign(id), new CookieOptions
                {
                    HttpOnly = true,
                    Secure = secure,
                    SameSite = secure ? SameSiteMode.None : SameSiteMode.Lax,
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
    /// <summary>
    /// The identity this request presented in a signed cookie, or null when the server is issuing one
    /// now. Safe to key a limit or an ownership check on.
    /// </summary>
    public static string? VerifiedVisitorId(this HttpContext ctx) =>
        ctx.Items[VerifiedKey] is true ? ctx.Items[ItemKey] as string : null;

    public static string VisitorId(this HttpContext ctx) =>
        ctx.Items[ItemKey] as string ?? throw new InvalidOperationException("Visitor identity middleware did not run.");

    private static string? Read(HttpContext ctx)
    {
        if (!ctx.Request.Cookies.TryGetValue(CookieName, out var raw) || string.IsNullOrEmpty(raw)) return null;
        var dot = raw.LastIndexOf('.');
        if (dot <= 0 || dot == raw.Length - 1) return null;
        var id = raw[..dot];
        var sig = raw[(dot + 1)..];
        var expected = Encoding.UTF8.GetBytes(Signature(id));
        var actual = Encoding.UTF8.GetBytes(sig);
        return expected.Length == actual.Length && CryptographicOperations.FixedTimeEquals(expected, actual) ? id : null;
    }

    private static string Sign(string id) => id + "." + Signature(id);

    private static string Signature(string id)
    {
        using var hmac = new HMACSHA256(key!);
        return Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes(id))).ToLowerInvariant();
    }
}
