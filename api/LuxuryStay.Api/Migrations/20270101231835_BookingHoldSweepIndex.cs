using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LuxuryStay.Api.Migrations;

/// <inheritdoc />
public partial class _20270101231835_BookingHoldSweepIndex : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateIndex(
            name: "IX_bookings_Status_HoldExpiresAt",
            table: "bookings",
            columns: new[] { "Status", "HoldExpiresAt" });
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropIndex(
            name: "IX_bookings_Status_HoldExpiresAt",
            table: "bookings");
    }
}
