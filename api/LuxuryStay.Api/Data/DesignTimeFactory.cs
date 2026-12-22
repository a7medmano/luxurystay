using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace LuxuryStay.Api.Data;

/// <summary>Lets <c>dotnet ef</c> build the model without starting the web host or reaching a database.</summary>
public sealed class DesignTimeFactory : IDesignTimeDbContextFactory<LuxuryStayDbContext>
{
    public LuxuryStayDbContext CreateDbContext(string[] args)
    {
        var cs = Environment.GetEnvironmentVariable("DATABASE_URL") is { Length: > 0 } url
            ? Infrastructure.Database.FromUrl(url, "luxurystay")
            : "Host=localhost;Database=luxurystay;Username=postgres;Search Path=luxurystay";
        return new LuxuryStayDbContext(new DbContextOptionsBuilder<LuxuryStayDbContext>().UseNpgsql(cs).Options);
    }
}
