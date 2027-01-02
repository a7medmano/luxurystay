using LuxuryStay.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace LuxuryStay.Api.Data;

public class LuxuryStayDbContext(DbContextOptions<LuxuryStayDbContext> options) : DbContext(options)
{
    public DbSet<Hotel> Hotels => Set<Hotel>();
    public DbSet<HotelPhoto> HotelPhotos => Set<HotelPhoto>();
    public DbSet<Amenity> Amenities => Set<Amenity>();
    public DbSet<HotelAmenity> HotelAmenities => Set<HotelAmenity>();
    public DbSet<RoomType> RoomTypes => Set<RoomType>();
    public DbSet<RoomAvailability> RoomAvailability => Set<RoomAvailability>();
    public DbSet<Booking> Bookings => Set<Booking>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Hotel>(e =>
        {
            e.ToTable("hotels");
            e.HasKey(x => x.Id);
            e.Property(x => x.Slug).HasMaxLength(120).IsRequired();
            e.Property(x => x.Name).HasMaxLength(200).IsRequired();
            e.Property(x => x.Type).HasMaxLength(40).IsRequired();
            e.Property(x => x.City).HasMaxLength(120).IsRequired();
            e.Property(x => x.CitySlug).HasMaxLength(120).IsRequired();
            e.Property(x => x.Area).HasMaxLength(160);
            e.Property(x => x.Address).HasMaxLength(240);
            e.Property(x => x.Country).HasMaxLength(120);
            e.Property(x => x.TimeZone).HasMaxLength(64);
            e.Property(x => x.OsmId).HasMaxLength(32);
            e.Property(x => x.Description).HasMaxLength(4000);
            e.HasIndex(x => x.Slug).IsUnique();
            e.HasIndex(x => x.CitySlug);
            e.HasIndex(x => x.Stars);
        });

        b.Entity<HotelPhoto>(e =>
        {
            e.ToTable("hotel_photos");
            e.HasKey(x => x.Id);
            e.Property(x => x.Path).HasMaxLength(200).IsRequired();
            e.Property(x => x.Credit).HasMaxLength(200);
            e.Property(x => x.Page).HasMaxLength(500);
            e.Property(x => x.License).HasMaxLength(60);
            e.HasOne(x => x.Hotel).WithMany(h => h.Photos).HasForeignKey(x => x.HotelId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(x => new { x.HotelId, x.Position });
        });

        b.Entity<Amenity>(e =>
        {
            e.ToTable("amenities");
            e.HasKey(x => x.Code);
            e.Property(x => x.Code).HasMaxLength(40);
            e.Property(x => x.Label).HasMaxLength(80).IsRequired();
        });

        b.Entity<HotelAmenity>(e =>
        {
            e.ToTable("hotel_amenities");
            e.HasKey(x => new { x.HotelId, x.AmenityCode });
            e.Property(x => x.AmenityCode).HasMaxLength(40);
            e.HasOne(x => x.Hotel).WithMany(h => h.Amenities).HasForeignKey(x => x.HotelId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Amenity).WithMany(a => a.Hotels).HasForeignKey(x => x.AmenityCode).OnDelete(DeleteBehavior.Cascade);
        });

        b.Entity<RoomType>(e =>
        {
            e.ToTable("room_types");
            e.HasKey(x => x.Id);
            e.Property(x => x.Code).HasMaxLength(20).IsRequired();
            e.Property(x => x.Name).HasMaxLength(80).IsRequired();
            e.Property(x => x.Beds).HasMaxLength(80);
            e.Property(x => x.BaseRate).HasPrecision(10, 2);
            e.PrimitiveCollection(x => x.Perks);
            e.HasOne(x => x.Hotel).WithMany(h => h.RoomTypes).HasForeignKey(x => x.HotelId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(x => new { x.HotelId, x.Code }).IsUnique();
        });

        b.Entity<RoomAvailability>(e =>
        {
            e.ToTable("room_availability");
            e.HasKey(x => new { x.RoomTypeId, x.Date });
            e.Property(x => x.Rate).HasPrecision(10, 2);
            e.HasOne(x => x.RoomType).WithMany(r => r.Availability).HasForeignKey(x => x.RoomTypeId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(x => x.Date);
        });

        b.Entity<Booking>(e =>
        {
            e.ToTable("bookings");
            e.HasKey(x => x.Id);
            e.Property(x => x.Reference).HasMaxLength(16).IsRequired();
            e.Property(x => x.GuestName).HasMaxLength(120).IsRequired();
            e.Property(x => x.GuestEmail).HasMaxLength(160).IsRequired();
            e.Property(x => x.GuestPhone).HasMaxLength(40);
            e.Property(x => x.Notes).HasMaxLength(1000);
            e.Property(x => x.GuestToken).HasMaxLength(64).IsRequired();
            e.Property(x => x.Status).HasMaxLength(20).IsRequired();
            e.Property(x => x.NightlyRate).HasPrecision(10, 2);
            e.Property(x => x.Subtotal).HasPrecision(10, 2);
            e.Property(x => x.Taxes).HasPrecision(10, 2);
            e.Property(x => x.Total).HasPrecision(10, 2);
            e.HasIndex(x => x.Reference).IsUnique();
            e.HasIndex(x => x.GuestToken);
            // The hold sweeper asks for the held bookings whose deadline has passed, every minute.
            e.HasIndex(x => new { x.Status, x.HoldExpiresAt });
            e.HasOne(x => x.Hotel).WithMany(h => h.Bookings).HasForeignKey(x => x.HotelId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.RoomType).WithMany().HasForeignKey(x => x.RoomTypeId).OnDelete(DeleteBehavior.Restrict);
        });
    }
}
