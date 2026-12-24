namespace LuxuryStay.Api.Infrastructure;

/// <summary>
/// Who is asking, for a limit that has to hold when the socket address is not the visitor.
///
/// Cloudflare sits in front of the deployment, so <see cref="HttpContext.Connection"/> reports the
/// edge and every visitor would share one bucket - the failure that let one caller lock out a whole
/// site. The visitor's own address is the header Cloudflare sets; the first hop of X-Forwarded-For
/// is the fallback for a deployment without it.
/// </summary>
public static class CallerAddress
{
    /// <summary>The caller's address, as far as the edge is willing to tell.</summary>
    public static string Of(HttpContext context)
    {
        var cloudflare = context.Request.Headers["CF-Connecting-IP"].ToString();
        if (!string.IsNullOrWhiteSpace(cloudflare)) return cloudflare.Trim();

        var forwarded = context.Request.Headers["X-Forwarded-For"].ToString();
        if (!string.IsNullOrWhiteSpace(forwarded)) return forwarded.Split(',')[0].Trim();

        return context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
    }
}
