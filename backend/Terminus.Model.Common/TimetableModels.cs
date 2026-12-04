namespace Terminus.Model.Common;

/// <summary>Vožnja s vremenima, poredanima po rednom broju.</summary>
public sealed record TripStopTimes(ITripModel Trip, IReadOnlyList<IStopTimeModel> StopTimes);

/// <summary>Sažetak vožnje za popise: prva i zadnja stanica s vremenima.</summary>
/// <param name="FirstDepartureTime">Sekunde od početka dana voznog reda; null ako vožnja nema vremena.</param>
/// <param name="LastArrivalTime">Sekunde od početka dana voznog reda; null ako vožnja nema vremena.</param>
public sealed record TripSummary(
    int StopCount,
    int? FirstDepartureTime,
    string? FirstStopName,
    int? LastArrivalTime,
    string? LastStopName);

/// <summary>Koliko podataka voznog reda instanca ima.</summary>
/// <param name="Alerts">Obavijesti za putnike; uvoz ih briše s voznim redom.</param>
public sealed record TimetableCounts(int Agencies, int Stops, int Routes, int Trips, int Seasons, int Alerts = 0);

/// <summary>Pravokutno područje karte (WGS84), rubovi uključeni.</summary>
public sealed record GeoBounds(double MinLatitude, double MinLongitude, double MaxLatitude, double MaxLongitude);

/// <summary>Varijanta ili vožnja koja prolazi stanicom, sa svim svojim stanicama redom.</summary>
/// <param name="Name">Naziv varijante ili kod vožnje.</param>
/// <param name="RouteName">Kratki ili dugi naziv linije.</param>
public sealed record StopSequenceUse(bool IsVariant, string Name, string? RouteName, IReadOnlyList<Guid> StopIds);
