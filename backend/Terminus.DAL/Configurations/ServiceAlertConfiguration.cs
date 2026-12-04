using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Terminus.DAL.Entities;

namespace Terminus.DAL.Configurations;

public class ServiceAlertConfiguration : IEntityTypeConfiguration<ServiceAlert>
{
    public void Configure(EntityTypeBuilder<ServiceAlert> builder)
    {
        builder.ToTable("service_alerts", t =>
        {
            t.HasCheckConstraint("ck_service_alerts_status", "status IN (0, 1)");
            t.HasCheckConstraint("ck_service_alerts_cause", "cause BETWEEN 1 AND 13");
            t.HasCheckConstraint("ck_service_alerts_effect", "effect BETWEEN 1 AND 11");
            t.HasCheckConstraint("ck_service_alerts_severity", "severity BETWEEN 1 AND 4");
        });

        builder.HasKey(e => e.Id);
        builder.Property(e => e.Id).HasDefaultValueSql("gen_random_uuid()");

        builder.ConfigureAuditColumns();

        builder.HasIndex(e => e.Status)
            .HasDatabaseName("ix_service_alerts_status");
    }
}

public class ServiceAlertTextConfiguration : IEntityTypeConfiguration<ServiceAlertText>
{
    public void Configure(EntityTypeBuilder<ServiceAlertText> builder)
    {
        builder.ToTable("service_alert_texts", t =>
            t.HasCheckConstraint("ck_service_alert_texts_header", "header <> ''"));

        builder.HasKey(e => e.Id);
        builder.Property(e => e.Id).HasDefaultValueSql("gen_random_uuid()");
        builder.Property(e => e.Language).IsRequired();
        builder.Property(e => e.Header).IsRequired();

        builder.HasOne(e => e.Alert)
            .WithMany(a => a.Texts)
            .HasForeignKey(e => e.AlertId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(e => new { e.AlertId, e.Language })
            .IsUnique()
            .HasDatabaseName("uq_service_alert_texts_alert_language");
    }
}

public class ServiceAlertPeriodConfiguration : IEntityTypeConfiguration<ServiceAlertPeriod>
{
    public void Configure(EntityTypeBuilder<ServiceAlertPeriod> builder)
    {
        builder.ToTable("service_alert_periods", t =>
            t.HasCheckConstraint("ck_service_alert_periods_range", "ends_at IS NULL OR ends_at > starts_at"));

        builder.HasKey(e => e.Id);
        builder.Property(e => e.Id).HasDefaultValueSql("gen_random_uuid()");

        builder.HasOne(e => e.Alert)
            .WithMany(a => a.Periods)
            .HasForeignKey(e => e.AlertId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(e => e.AlertId)
            .HasDatabaseName("ix_service_alert_periods_alert_id");
    }
}

public class ServiceAlertEntityConfiguration : IEntityTypeConfiguration<ServiceAlertEntity>
{
    public void Configure(EntityTypeBuilder<ServiceAlertEntity> builder)
    {
        builder.ToTable("service_alert_entities", t =>
        {
            t.HasCheckConstraint("ck_service_alert_entities_any",
                "num_nonnulls(agency_id, route_id, route_type, stop_id) > 0");
            t.HasCheckConstraint("ck_service_alert_entities_direction",
                "direction_id IS NULL OR (direction_id IN (0, 1) AND route_id IS NOT NULL)");
        });

        builder.HasKey(e => e.Id);
        builder.Property(e => e.Id).HasDefaultValueSql("gen_random_uuid()");

        builder.HasOne(e => e.Alert)
            .WithMany(a => a.Entities)
            .HasForeignKey(e => e.AlertId)
            .OnDelete(DeleteBehavior.Cascade);

        // Brisanje linije, stanice ili prijevoznika briše i selektore koji na njih pokazuju.
        builder.HasOne(e => e.Agency)
            .WithMany()
            .HasForeignKey(e => e.AgencyId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(e => e.Route)
            .WithMany()
            .HasForeignKey(e => e.RouteId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(e => e.Stop)
            .WithMany()
            .HasForeignKey(e => e.StopId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(e => new { e.AlertId, e.Sequence })
            .IsUnique()
            .HasDatabaseName("uq_service_alert_entities_alert_sequence");

        builder.HasIndex(e => e.AgencyId)
            .HasDatabaseName("ix_service_alert_entities_agency_id");

        builder.HasIndex(e => e.RouteId)
            .HasDatabaseName("ix_service_alert_entities_route_id");

        builder.HasIndex(e => e.StopId)
            .HasDatabaseName("ix_service_alert_entities_stop_id");
    }
}
