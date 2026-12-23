using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LuxuryStay.Api.Migrations;

/// <inheritdoc />
public partial class _20261223024306_BookingVisitorId : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "VisitorId",
            table: "bookings",
            type: "text",
            nullable: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "VisitorId",
            table: "bookings");
    }
}
