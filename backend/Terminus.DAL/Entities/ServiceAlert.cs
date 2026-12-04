namespace Terminus.DAL.Entities;

/// <summary>Obavijest za putnike (GTFS-RT Alert).</summary>
public class ServiceAlert : IAuditable
{
    public Guid Id { get; set; }

    /// <summary>0 skica, 1 objavljena.</summary>
    public short Status { get; set; }

    public short Cause { get; set; }
    public short Effect { get; set; }
    public short Severity { get; set; }
    public DateTime? PublishedAt { get; set; }
    public string? PublishedBy { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public ICollection<ServiceAlertText> Texts { get; set; } = new List<ServiceAlertText>();
    public ICollection<ServiceAlertPeriod> Periods { get; set; } = new List<ServiceAlertPeriod>();
    public ICollection<ServiceAlertEntity> Entities { get; set; } = new List<ServiceAlertEntity>();
}

/// <summary>Tekst obavijesti na jednom jeziku.</summary>
public class ServiceAlertText
{
    public Guid Id { get; set; }
    public Guid AlertId { get; set; }

    /// <summary>Redoslijed; prvi jezik je glavni.</summary>
    public int Sequence { get; set; }

    public string Language { get; set; } = null!;
    public string Header { get; set; } = null!;
    public string? Description { get; set; }
    public string? Url { get; set; }

    public ServiceAlert Alert { get; set; } = null!;
}

/// <summary>Razdoblje u kojem obavijest vrijedi (GTFS-RT TimeRange); kraj nije uključen.</summary>
public class ServiceAlertPeriod
{
    public Guid Id { get; set; }
    public Guid AlertId { get; set; }
    public DateTime StartsAt { get; set; }

    /// <summary>Null znači do daljnjega.</summary>
    public DateTime? EndsAt { get; set; }

    public ServiceAlert Alert { get; set; } = null!;
}

/// <summary>Na što se obavijest odnosi (GTFS-RT EntitySelector); sva zadana polja moraju vrijediti.</summary>
public class ServiceAlertEntity
{
    public Guid Id { get; set; }
    public Guid AlertId { get; set; }
    public int Sequence { get; set; }
    public Guid? AgencyId { get; set; }
    public Guid? RouteId { get; set; }
    public short? RouteType { get; set; }
    public short? DirectionId { get; set; }
    public Guid? StopId { get; set; }

    public ServiceAlert Alert { get; set; } = null!;
    public Agency? Agency { get; set; }
    public Route? Route { get; set; }
    public Stop? Stop { get; set; }
}
