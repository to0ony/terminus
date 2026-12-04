using Terminus.Model.Common.Enums;

namespace Terminus.Model.Common;

/// <summary>Broj obavijesti po stanju.</summary>
public sealed record ServiceAlertCounts(int Draft, int Active, int Upcoming, int Ended);

public sealed record AlertAgencyRef(Guid Id, string Code, string Name);

public sealed record AlertRouteRef(
    Guid Id,
    string Code,
    string? ShortName,
    string? LongName,
    string? Color,
    string? TextColor,
    RouteType RouteType,
    Guid AgencyId);

public sealed record AlertStopRef(
    Guid Id, string Code, string Name, string? PlatformCode, double? Latitude = null, double? Longitude = null);

/// <summary>Ono na što selektori obavijesti pokazuju, po Id-u.</summary>
public sealed record AlertReferences(
    IReadOnlyDictionary<Guid, AlertAgencyRef> Agencies,
    IReadOnlyDictionary<Guid, AlertRouteRef> Routes,
    IReadOnlyDictionary<Guid, AlertStopRef> Stops)
{
    public static readonly AlertReferences Empty = new(
        new Dictionary<Guid, AlertAgencyRef>(),
        new Dictionary<Guid, AlertRouteRef>(),
        new Dictionary<Guid, AlertStopRef>());
}

/// <summary>Stanica (s peronima) i linije koje kroz nju prolaze, za obavijesti na javnoj ploči.</summary>
public sealed record StopAlertScope(IReadOnlySet<Guid> StopIds, IReadOnlyList<AlertRouteRef> Routes);
