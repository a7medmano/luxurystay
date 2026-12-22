using System.Text.RegularExpressions;
using LuxuryStay.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace LuxuryStay.Api.Infrastructure;

/// <summary>
/// Works out which database to use and keeps this service inside its own Postgres schema.
/// The shared free instance also holds other projects, so every connection carries
/// <c>Search Path</c> set to this service's schema and nothing else.
/// </summary>
public static partial class Database
{
    public const string DefaultSchema = "luxurystay";

    [GeneratedRegex("^[a-z_][a-z0-9_]{0,62}$")]
    private static partial Regex SchemaPattern();

    /// <summary>The schema this service owns. Only a plain lower-case identifier is accepted.</summary>
    public static string Schema(IConfiguration config)
    {
        var raw = Environment.GetEnvironmentVariable("LUXURYSTAY_SCHEMA")
                  ?? config["Database:Schema"]
                  ?? DefaultSchema;
        if (!SchemaPattern().IsMatch(raw))
            throw new InvalidOperationException($"Schema name '{raw}' is not a plain lower-case identifier.");
        return raw;
    }

    /// <summary>Connection string for the app, from DATABASE_URL or ConnectionStrings:LuxuryStay.</summary>
    public static string ConnectionString(IConfiguration config, string schema)
    {
        var url = Environment.GetEnvironmentVariable("DATABASE_URL");
        if (!string.IsNullOrWhiteSpace(url)) return FromUrl(url, schema);

        var cs = config.GetConnectionString("LuxuryStay");
        if (string.IsNullOrWhiteSpace(cs))
            throw new InvalidOperationException("Set DATABASE_URL or ConnectionStrings:LuxuryStay.");
        return WithSearchPath(cs, schema);
    }

    /// <summary>Builds an Npgsql connection string from a <c>postgres://user:pass@host:port/db</c> URL.</summary>
    public static string FromUrl(string url, string schema)
    {
        var uri = new Uri(url.Replace("postgres://", "postgresql://", StringComparison.OrdinalIgnoreCase));
        var userInfo = uri.UserInfo.Split(':', 2);
        var builder = new Npgsql.NpgsqlConnectionStringBuilder
        {
            Host = uri.Host,
            Port = uri.IsDefaultPort ? 5432 : uri.Port,
            Database = uri.AbsolutePath.Trim('/'),
            Username = Uri.UnescapeDataString(userInfo[0]),
            Password = userInfo.Length > 1 ? Uri.UnescapeDataString(userInfo[1]) : null,
        };
        if (uri.Query.Contains("sslmode=require", StringComparison.OrdinalIgnoreCase)) builder.SslMode = Npgsql.SslMode.Require;
        return WithSearchPath(builder.ConnectionString, schema);
    }

    private static string WithSearchPath(string connectionString, string schema)
    {
        var builder = new Npgsql.NpgsqlConnectionStringBuilder(connectionString)
        {
            SearchPath = schema,   // this service sees its own schema only
            IncludeErrorDetail = false,
            MaxPoolSize = 20,
        };
        return builder.ConnectionString;
    }

    /// <summary>
    /// Creates the schema when it is missing, applies migrations, then seeds once.
    /// Nothing outside this service's schema is read, written or dropped.
    /// </summary>
    public static async Task InitializeAsync(LuxuryStayDbContext db, string schema, ILogger logger, CancellationToken ct)
    {
        // Identifier is validated by Schema(), so it cannot carry SQL.
#pragma warning disable EF1003 // schema identifier, checked against ^[a-z_][a-z0-9_]{0,62}$
        await db.Database.ExecuteSqlRawAsync("CREATE SCHEMA IF NOT EXISTS \"" + schema + "\"", ct);
#pragma warning restore EF1003
        var pending = (await db.Database.GetPendingMigrationsAsync(ct)).ToList();
        if (pending.Count > 0)
        {
            logger.LogInformation("Applying {Count} migration(s) in schema {Schema}", pending.Count, schema);
            await db.Database.MigrateAsync(ct);
        }
        await SeedData.SeedAsync(db, logger, ct);
    }
}
