using System.Net;
using LuxuryStay.Api.Infrastructure;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Xunit;

namespace LuxuryStay.Api.Tests;

/// <summary>
/// The health endpoint and the request id, exercised through a real Kestrel host that maps the same
/// HealthEndpoints.MapHealth and RequestId.UseRequestId the API maps, so the test cannot drift from
/// the wiring. The database itself is a stub here; the last test uses the real probe.
/// </summary>
public sealed class HealthAndRequestIdTests
{
    private sealed class StubProbe(bool ok) : IStorageProbe
    {
        public Task<StorageStatus> CheckAsync(CancellationToken ct) => Task.FromResult(
            ok ? new StorageStatus(true, null, 2) : new StorageStatus(false, "connection failed", 3));
    }

    private static async Task<WebApplication> StartAsync(IStorageProbe probe)
    {
        var builder = WebApplication.CreateBuilder();
        builder.Logging.ClearProviders();
        builder.WebHost.UseUrls("http://127.0.0.1:0");
        builder.Services.AddSingleton(probe);

        var app = builder.Build();
        app.UseRequestId();
        app.MapHealth("test_schema");
        await app.StartAsync();
        return app;
    }

    private static HttpClient ClientFor(WebApplication app)
    {
        var address = app.Services.GetRequiredService<IServer>()
            .Features.Get<IServerAddressesFeature>()!.Addresses.First();
        return new HttpClient { BaseAddress = new Uri(address) };
    }

    [Fact]
    public async Task Health_answers_200_and_names_the_storage_when_the_database_answers()
    {
        await using var app = await StartAsync(new StubProbe(true));
        using var client = ClientFor(app);

        using var response = await client.GetAsync("/health");
        var body = await response.Content.ReadAsStringAsync();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Contains("\"status\":\"ok\"", body);
        Assert.Contains("\"storage\":\"postgres\"", body);
    }

    [Fact]
    public async Task Health_answers_503_when_storage_does_not_answer()
    {
        await using var app = await StartAsync(new StubProbe(false));
        using var client = ClientFor(app);

        using var response = await client.GetAsync("/health");
        var body = await response.Content.ReadAsStringAsync();

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        Assert.Contains("\"status\":\"degraded\"", body);
        Assert.Contains("\"storage\":\"unavailable\"", body);
        Assert.Contains("\"reason\":\"connection failed\"", body);
    }

    [Fact]
    public async Task The_older_api_health_path_answers_the_same_way()
    {
        await using var app = await StartAsync(new StubProbe(true));
        using var client = ClientFor(app);

        using var response = await client.GetAsync("/api/health");
        var body = await response.Content.ReadAsStringAsync();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Contains("\"storage\":\"postgres\"", body);
    }

    [Fact]
    public async Task The_real_probe_reports_a_dead_database_instead_of_throwing()
    {
        // Nothing listens on port 1, so this is a real connection attempt that must fail, not a stub.
        var probe = new NpgsqlStorageProbe(
            "Host=127.0.0.1;Port=1;Database=none;Username=none;Password=none;Timeout=2;SSL Mode=Disable",
            TimeSpan.FromSeconds(3));

        var status = await probe.CheckAsync(CancellationToken.None);

        Assert.False(status.Ok);
        Assert.False(string.IsNullOrWhiteSpace(status.Reason));
        Assert.DoesNotContain("Password", status.Reason);
        Assert.True(status.ElapsedMs < 4000, $"the deadline did not hold: {status.ElapsedMs} ms");
    }

    [Fact]
    public async Task A_well_formed_request_id_from_the_caller_is_kept()
    {
        await using var app = await StartAsync(new StubProbe(true));
        using var client = ClientFor(app);
        using var request = new HttpRequestMessage(HttpMethod.Get, "/health");
        request.Headers.Add(RequestId.Header, "check-0123456789");

        using var response = await client.SendAsync(request);

        Assert.Equal("check-0123456789", response.Headers.GetValues(RequestId.Header).Single());
    }

    [Fact]
    public async Task A_request_id_that_could_forge_a_log_line_is_replaced()
    {
        await using var app = await StartAsync(new StubProbe(true));
        using var client = ClientFor(app);
        using var request = new HttpRequestMessage(HttpMethod.Get, "/health");
        request.Headers.TryAddWithoutValidation(RequestId.Header, "abc");

        using var response = await client.SendAsync(request);

        var id = response.Headers.GetValues(RequestId.Header).Single();
        Assert.NotEqual("abc", id);
        Assert.Matches("^[A-Za-z0-9._:-]{8,128}$", id);
    }
}
