using System.ComponentModel.DataAnnotations;
using Terminus.Model.Common.Enums;

namespace Terminus.WebApi.Contracts.Alerts;

/// <summary>
/// Tijelo zahtjeva za stvaranje (POST, uvijek kao skica) i izmjenu (PUT) obavijesti.
/// Status se mijenja zasebno (objava, povlačenje, završetak).
/// </summary>
public class ServiceAlertRequest
{
    public AlertCause Cause { get; set; } = AlertCause.UnknownCause;
    public AlertEffect Effect { get; set; } = AlertEffect.UnknownEffect;
    public AlertSeverity Severity { get; set; } = AlertSeverity.UnknownSeverity;

    /// <summary>Tekst po jezicima; prvi je glavni.</summary>
    [Required]
    public List<ServiceAlertTextRequest> Texts { get; set; } = [];

    /// <summary>Kada obavijest vrijedi. Vremena s odmakom (npr. "2026-12-10T08:00:00+01:00") ili u UTC-u.</summary>
    public List<ServiceAlertPeriodRequest> Periods { get; set; } = [];

    /// <summary>Na što se odnosi; vrijedi za svaku stavku.</summary>
    public List<ServiceAlertEntityRequest> Entities { get; set; } = [];
}

public class ServiceAlertTextRequest
{
    /// <summary>Oznaka jezika, npr. "hr" ili "en".</summary>
    [Required]
    public string? Language { get; set; }

    [Required]
    public string? Header { get; set; }

    public string? Description { get; set; }

    /// <summary>Adresa s više informacija.</summary>
    public string? Url { get; set; }
}

public class ServiceAlertPeriodRequest
{
    [Required]
    public DateTimeOffset? Start { get; set; }

    /// <summary>Izostavljeno znači do daljnjega.</summary>
    public DateTimeOffset? End { get; set; }
}

/// <summary>Sva zadana polja moraju vrijediti; smjer samo uz liniju.</summary>
public class ServiceAlertEntityRequest
{
    public Guid? AgencyId { get; set; }
    public Guid? RouteId { get; set; }
    public RouteType? RouteType { get; set; }
    public TripDirection? DirectionId { get; set; }
    public Guid? StopId { get; set; }
}

/// <summary>Query parametri za popis obavijesti.</summary>
public class ServiceAlertListQuery
{
    /// <summary>Traži po naslovu.</summary>
    public string? Search { get; set; }

    public AlertState? State { get; set; }
    public Guid? RouteId { get; set; }
    public Guid? StopId { get; set; }
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
}

/// <param name="State">Stanje sada: skica, aktivna, zakazana ili završena.</param>
public record ServiceAlertResponse(
    Guid Id,
    AlertStatus Status,
    AlertState State,
    AlertCause Cause,
    AlertEffect Effect,
    AlertSeverity Severity,
    IReadOnlyList<ServiceAlertTextResponse> Texts,
    IReadOnlyList<ServiceAlertPeriodResponse> Periods,
    IReadOnlyList<ServiceAlertEntityResponse> Entities,
    DateTime? PublishedAt,
    string? PublishedBy,
    DateTime CreatedAt,
    DateTime UpdatedAt);

public record ServiceAlertTextResponse(string Language, string Header, string? Description, string? Url);

public record ServiceAlertPeriodResponse(DateTime Start, DateTime? End);

/// <summary>Selektor s nazivima onoga na što pokazuje.</summary>
public record ServiceAlertEntityResponse(
    Guid? AgencyId,
    Guid? RouteId,
    RouteType? RouteType,
    TripDirection? DirectionId,
    Guid? StopId,
    AlertAgencyResponse? Agency,
    AlertRouteResponse? Route,
    AlertStopResponse? Stop);

public record AlertAgencyResponse(Guid Id, string Code, string Name);

public record AlertRouteResponse(
    Guid Id,
    string Code,
    string? ShortName,
    string? LongName,
    string? Color,
    string? TextColor,
    RouteType RouteType);

/// <param name="Latitude">Položaj za kartu uz obavijest; prazno ako stanica nije smještena.</param>
public record AlertStopResponse(
    Guid Id, string Code, string Name, string? PlatformCode, double? Latitude, double? Longitude);

public record ServiceAlertCountsResponse(int Draft, int Active, int Upcoming, int Ended);

/// <summary>Obavijest za javne stranice: tekst na jednom jeziku i razdoblje koje traje.</summary>
/// <param name="End">Null znači do daljnjega.</param>
/// <param name="Routes">Linije koje obavijest izričito navodi.</param>
public record PublicAlertResponse(
    Guid Id,
    AlertCause Cause,
    AlertEffect Effect,
    AlertSeverity Severity,
    string Language,
    string Header,
    string? Description,
    string? Url,
    DateTime Start,
    DateTime? End,
    IReadOnlyList<AlertRouteResponse> Routes,
    IReadOnlyList<PublicAlertTargetResponse> Targets,
    IReadOnlyList<AlertStopResponse> Stops);

/// <summary>Selektor obavijesti: sva navedena polja vrijede zajedno (GTFS-RT EntitySelector).</summary>
public record PublicAlertTargetResponse(
    Guid? AgencyId,
    Guid? RouteId,
    RouteType? RouteType,
    TripDirection? DirectionId,
    Guid? StopId);
