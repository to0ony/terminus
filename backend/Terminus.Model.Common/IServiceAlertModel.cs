using Terminus.Model.Common.Enums;

namespace Terminus.Model.Common;

/// <summary>
/// Obavijest za putnike (GTFS-RT Service Alert): što se događa, kada i na koje
/// linije, stanice ili prijevoznike se odnosi.
/// </summary>
public interface IServiceAlertModel
{
    Guid Id { get; set; }

    AlertStatus Status { get; set; }
    AlertCause Cause { get; set; }
    AlertEffect Effect { get; set; }
    AlertSeverity Severity { get; set; }

    /// <summary>Tekst po jezicima; prvi je glavni (prikazuje se kad traženog jezika nema).</summary>
    IReadOnlyList<IServiceAlertTextModel> Texts { get; set; }

    /// <summary>Kada promjena vrijedi; poredano po početku.</summary>
    IReadOnlyList<IServiceAlertPeriodModel> Periods { get; set; }

    /// <summary>Na što se odnosi; obavijest vrijedi za svaki selektor (ILI).</summary>
    IReadOnlyList<IServiceAlertEntityModel> Entities { get; set; }

    /// <summary>Kad je obavijest zadnji put objavljena; null za skicu.</summary>
    DateTime? PublishedAt { get; set; }

    /// <summary>Tko ju je objavio (korisničko ime); null za skicu.</summary>
    string? PublishedBy { get; set; }

    DateTime CreatedAt { get; set; }
    DateTime UpdatedAt { get; set; }
}

/// <summary>Tekst obavijesti na jednom jeziku.</summary>
public interface IServiceAlertTextModel
{
    /// <summary>Oznaka jezika (BCP 47), npr. "hr" ili "en".</summary>
    string Language { get; set; }

    /// <summary>Kratki naslov.</summary>
    string Header { get; set; }

    string? Description { get; set; }

    /// <summary>Adresa s više informacija.</summary>
    string? Url { get; set; }
}

/// <summary>Razdoblje u kojem obavijest vrijedi; kraj nije uključen.</summary>
public interface IServiceAlertPeriodModel
{
    DateTime Start { get; set; }

    /// <summary>Null znači do daljnjega.</summary>
    DateTime? End { get; set; }
}

/// <summary>
/// Selektor (GTFS-RT EntitySelector): sva zadana polja moraju vrijediti (I).
/// Smjer ide samo uz liniju.
/// </summary>
public interface IServiceAlertEntityModel
{
    Guid? AgencyId { get; set; }
    Guid? RouteId { get; set; }
    RouteType? RouteType { get; set; }
    TripDirection? DirectionId { get; set; }
    Guid? StopId { get; set; }
}
