using System.Net;
using LuxuryStay.Api.Infrastructure;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Xunit;

namespace LuxuryStay.Api.Tests;

/// <summary>
/// The booking limit, exercised through a real Kestrel host that wires the same
/// RateLimits.AddCallerBookingLimits, VisitorIdentity middleware and RequireRateLimiting the API
/// wires, so the partition these tests see is the partition production runs.
///
/// The first test is the one that would have caught the defect: one visitor, two addresses. Keyed on
/// the address it stayed green at six bookings, because each address had its own allowance of five;
/// keyed on the visitor the sixth is refused.
/// </summary>
public sealed class RateLimitPartitionTests
{
    private static async Task<(WebApplication App, HttpClient Client)> StartAsync()
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Visitor:Key"] = "test-key-for-the-booking-rate-limit-partition",
        }).Build();

        var builder = WebApplication.CreateBuilder();
        builder.Logging.ClearProviders();
        builder.WebHost.UseUrls("http://127.0.0.1:0");
        builder.Configuration.AddConfiguration(config);
        VisitorIdentity.Configure(config, LoggerFactory.Create(b => b.AddConsole()).CreateLogger("VisitorIdentity"));
        // The same problem-document services Program registers: the rejection path writes one, and a
        // test host without them answers 500 for a refusal and never notices it is not a 429.
        builder.Services.AddProblemResponses();
        builder.Services.AddCallerBookingLimits();

        var app = builder.Build();
        app.UseVisitorIdentity();
        app.UseRouting();
        app.UseRateLimiter();
        app.MapPost("/booking", () => Results.Ok(new { held = true }))
            .RequireRateLimiting(RateLimits.BookingPolicy);
        await app.StartAsync();

        var address = app.Services.GetRequiredService<IServer>()
            .Features.Get<IServerAddressesFeature>()!.Addresses.First();
        return (app, new HttpClient { BaseAddress = new Uri(address) });
    }

    private static async Task<HttpResponseMessage> BookAsync(HttpClient client, string address, string? cookie)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, "/booking");
        request.Headers.Add("CF-Connecting-IP", address);
        if (cookie is not null) request.Headers.Add("Cookie", cookie);
        return await client.SendAsync(request);
    }

    [Fact]
    public async Task One_visitor_booking_from_two_addresses_spends_one_allowance()
    {
        var (app, client) = await StartAsync();
        await using var _ = app;
        using var clientScope = client;

        using var first = await BookAsync(client, "203.0.113.10", null);
        var cookie = first.Headers.GetValues("Set-Cookie").Single().Split(';')[0];
        Assert.Equal(HttpStatusCode.OK, first.StatusCode);

        var allowed = 0;
        var refused = 0;
        for (var i = 0; i < 6; i++)
        {
            var address = i % 2 == 0 ? "203.0.113.10" : "198.51.100.7";
            using var response = await BookAsync(client, address, cookie);
            if (response.StatusCode == HttpStatusCode.TooManyRequests) refused++;
            else allowed++;
        }

        Assert.Equal(5, allowed);
        Assert.Equal(1, refused);
    }

    [Fact]
    public async Task A_request_with_no_identity_is_counted_by_its_address()
    {
        var (app, client) = await StartAsync();
        await using var _ = app;
        using var clientScope = client;

        var allowed = 0;
        var refused = 0;
        for (var i = 0; i < 6; i++)
        {
            using var response = await BookAsync(client, "203.0.113.99", null);
            if (response.StatusCode == HttpStatusCode.TooManyRequests) refused++;
            else allowed++;
        }

        Assert.Equal(5, allowed);
        Assert.Equal(1, refused);
    }
}
