using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace LuxuryStay.Api.Migrations;

/// <inheritdoc />
public partial class _20261222204020_InitialCreate : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "amenities",
            columns: table => new
            {
                Code = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                Label = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_amenities", x => x.Code);
            });

        migrationBuilder.CreateTable(
            name: "hotels",
            columns: table => new
            {
                Id = table.Column<int>(type: "integer", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                Slug = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                Name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                Type = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                City = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                CitySlug = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                Area = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                Address = table.Column<string>(type: "character varying(240)", maxLength: 240, nullable: false),
                Country = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                Lat = table.Column<double>(type: "double precision", nullable: false),
                Lon = table.Column<double>(type: "double precision", nullable: false),
                Stars = table.Column<int>(type: "integer", nullable: true),
                Website = table.Column<string>(type: "text", nullable: true),
                Phone = table.Column<string>(type: "text", nullable: true),
                Email = table.Column<string>(type: "text", nullable: true),
                Wikipedia = table.Column<string>(type: "text", nullable: true),
                RoomCount = table.Column<int>(type: "integer", nullable: true),
                CheckIn = table.Column<string>(type: "text", nullable: true),
                CheckOut = table.Column<string>(type: "text", nullable: true),
                TimeZone = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                Description = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: true),
                DescriptionUrl = table.Column<string>(type: "text", nullable: true),
                OsmId = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_hotels", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "hotel_amenities",
            columns: table => new
            {
                HotelId = table.Column<int>(type: "integer", nullable: false),
                AmenityCode = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_hotel_amenities", x => new { x.HotelId, x.AmenityCode });
                table.ForeignKey(
                    name: "FK_hotel_amenities_amenities_AmenityCode",
                    column: x => x.AmenityCode,
                    principalTable: "amenities",
                    principalColumn: "Code",
                    onDelete: ReferentialAction.Cascade);
                table.ForeignKey(
                    name: "FK_hotel_amenities_hotels_HotelId",
                    column: x => x.HotelId,
                    principalTable: "hotels",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "hotel_photos",
            columns: table => new
            {
                Id = table.Column<int>(type: "integer", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                HotelId = table.Column<int>(type: "integer", nullable: false),
                Path = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                Credit = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                Page = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                License = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: true),
                Real = table.Column<bool>(type: "boolean", nullable: false),
                Position = table.Column<int>(type: "integer", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_hotel_photos", x => x.Id);
                table.ForeignKey(
                    name: "FK_hotel_photos_hotels_HotelId",
                    column: x => x.HotelId,
                    principalTable: "hotels",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "room_types",
            columns: table => new
            {
                Id = table.Column<int>(type: "integer", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                HotelId = table.Column<int>(type: "integer", nullable: false),
                Code = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                Name = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                Beds = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                SizeSqm = table.Column<int>(type: "integer", nullable: false),
                Sleeps = table.Column<int>(type: "integer", nullable: false),
                BaseRate = table.Column<decimal>(type: "numeric(10,2)", precision: 10, scale: 2, nullable: false),
                Perks = table.Column<string[]>(type: "text[]", nullable: false),
                Refundable = table.Column<bool>(type: "boolean", nullable: false),
                Inventory = table.Column<int>(type: "integer", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_room_types", x => x.Id);
                table.ForeignKey(
                    name: "FK_room_types_hotels_HotelId",
                    column: x => x.HotelId,
                    principalTable: "hotels",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "bookings",
            columns: table => new
            {
                Id = table.Column<int>(type: "integer", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                Reference = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                HotelId = table.Column<int>(type: "integer", nullable: false),
                RoomTypeId = table.Column<int>(type: "integer", nullable: false),
                GuestName = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                GuestEmail = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                GuestPhone = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                Notes = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                GuestToken = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                CheckIn = table.Column<DateOnly>(type: "date", nullable: false),
                CheckOut = table.Column<DateOnly>(type: "date", nullable: false),
                Nights = table.Column<int>(type: "integer", nullable: false),
                Adults = table.Column<int>(type: "integer", nullable: false),
                Rooms = table.Column<int>(type: "integer", nullable: false),
                NightlyRate = table.Column<decimal>(type: "numeric(10,2)", precision: 10, scale: 2, nullable: false),
                Subtotal = table.Column<decimal>(type: "numeric(10,2)", precision: 10, scale: 2, nullable: false),
                Taxes = table.Column<decimal>(type: "numeric(10,2)", precision: 10, scale: 2, nullable: false),
                Total = table.Column<decimal>(type: "numeric(10,2)", precision: 10, scale: 2, nullable: false),
                Status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                CancelledAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_bookings", x => x.Id);
                table.ForeignKey(
                    name: "FK_bookings_hotels_HotelId",
                    column: x => x.HotelId,
                    principalTable: "hotels",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
                table.ForeignKey(
                    name: "FK_bookings_room_types_RoomTypeId",
                    column: x => x.RoomTypeId,
                    principalTable: "room_types",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateTable(
            name: "room_availability",
            columns: table => new
            {
                RoomTypeId = table.Column<int>(type: "integer", nullable: false),
                Date = table.Column<DateOnly>(type: "date", nullable: false),
                RoomsAvailable = table.Column<int>(type: "integer", nullable: false),
                Rate = table.Column<decimal>(type: "numeric(10,2)", precision: 10, scale: 2, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_room_availability", x => new { x.RoomTypeId, x.Date });
                table.ForeignKey(
                    name: "FK_room_availability_room_types_RoomTypeId",
                    column: x => x.RoomTypeId,
                    principalTable: "room_types",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(
            name: "IX_bookings_GuestToken",
            table: "bookings",
            column: "GuestToken");

        migrationBuilder.CreateIndex(
            name: "IX_bookings_HotelId",
            table: "bookings",
            column: "HotelId");

        migrationBuilder.CreateIndex(
            name: "IX_bookings_Reference",
            table: "bookings",
            column: "Reference",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_bookings_RoomTypeId",
            table: "bookings",
            column: "RoomTypeId");

        migrationBuilder.CreateIndex(
            name: "IX_hotel_amenities_AmenityCode",
            table: "hotel_amenities",
            column: "AmenityCode");

        migrationBuilder.CreateIndex(
            name: "IX_hotel_photos_HotelId_Position",
            table: "hotel_photos",
            columns: new[] { "HotelId", "Position" });

        migrationBuilder.CreateIndex(
            name: "IX_hotels_CitySlug",
            table: "hotels",
            column: "CitySlug");

        migrationBuilder.CreateIndex(
            name: "IX_hotels_Slug",
            table: "hotels",
            column: "Slug",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_hotels_Stars",
            table: "hotels",
            column: "Stars");

        migrationBuilder.CreateIndex(
            name: "IX_room_availability_Date",
            table: "room_availability",
            column: "Date");

        migrationBuilder.CreateIndex(
            name: "IX_room_types_HotelId_Code",
            table: "room_types",
            columns: new[] { "HotelId", "Code" },
            unique: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "bookings");

        migrationBuilder.DropTable(
            name: "hotel_amenities");

        migrationBuilder.DropTable(
            name: "hotel_photos");

        migrationBuilder.DropTable(
            name: "room_availability");

        migrationBuilder.DropTable(
            name: "amenities");

        migrationBuilder.DropTable(
            name: "room_types");

        migrationBuilder.DropTable(
            name: "hotels");
    }
}
