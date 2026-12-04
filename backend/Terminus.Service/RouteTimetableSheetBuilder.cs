using Terminus.Model.Common;
using Terminus.Service.Common;

namespace Terminus.Service;

/// <summary>
/// Slaže vozni red linije za PDF: tip dana po stranici, u njemu smjerovi, a u
/// smjeru stanice u redovima i vožnje u stupcima, po <see cref="Columns"/> u bloku.
/// </summary>
internal static class RouteTimetableSheetBuilder
{
    /// <summary>Koliko vožnji stane u širinu stranice; ostatak ide u blok ispod.</summary>
    public const int Columns = 18;

    /// <summary>S ovoliko vožnji ili manje po smjeru, smjerovi stoje jedan do drugog.</summary>
    public const int Narrow = 6;

    /// <param name="days">Tipovi dana redom ispisa, svaki s tablicom po smjeru (bez vožnji ako taj dan ne vozi).</param>
    public static RouteTimetableSheet Build(
        IRouteModel route,
        IReadOnlyList<(IServiceCalendarModel Calendar, IReadOnlyList<RouteTimetable> Directions)> days)
    {
        var running = new List<SheetDay>();
        var idle = new List<string>();

        foreach (var (calendar, timetables) in days)
        {
            var directions = timetables
                .Select(Direction)
                .OfType<SheetDirection>()
                .ToList();
            if (directions.Count == 0)
            {
                idle.Add(calendar.Name);
                continue;
            }

            var narrow = directions.Count > 1 && directions.All(d => d.TripCount <= Narrow);
            running.Add(new SheetDay(calendar.Name, calendar.StartDate, calendar.EndDate, narrow, directions));
        }

        return new RouteTimetableSheet(route, running, idle);
    }

    /// <returns>Null ako u smjeru nema vožnji.</returns>
    private static SheetDirection? Direction(RouteTimetable timetable)
    {
        var trips = timetable.Trips;
        if (trips.Count == 0)
        {
            return null;
        }

        // Samo stanice na kojima staje barem jedna vožnja.
        var rows = Enumerable.Range(0, timetable.Stops.Count)
            .Where(i => trips.Any(t => t.Times[i] is not null))
            .ToList();

        // Glavni natpis smjera je najčešći; vožnje s drugim natpisom dobiju slovo.
        var label = trips
            .Select(t => t.Trip.Headsign)
            .OfType<string>()
            .CountBy(h => h)
            .OrderByDescending(h => h.Value)
            .Select(h => h.Key)
            .FirstOrDefault();
        var variants = trips
            .Select(t => t.Trip.Headsign)
            .OfType<string>()
            .Where(h => h != label)
            .Distinct()
            .ToList();

        var columns = trips
            .Select(t =>
            {
                var variant = t.Trip.Headsign is { } headsign ? variants.IndexOf(headsign) : -1;
                return new SheetTrip(
                    variant >= 0 ? Letter(variant) : null,
                    rows.Select(i => t.Times[i]?.DepartureTime).ToList());
            })
            .ToList();

        return new SheetDirection(
            rows.Select(i => timetable.Stops[i].Name).ToList(),
            columns.Chunk(Columns).Select(c => (IReadOnlyList<SheetTrip>)c).ToList(),
            variants.Select((v, i) => new SheetVariant(Letter(i), v)).ToList(),
            trips.Count);
    }

    private static string Letter(int index) => ((char)('a' + index % 26)).ToString();
}

/// <param name="Days">Tipovi dana u kojima linija vozi, svaki na svojoj stranici.</param>
/// <param name="Idle">Nazivi tipova dana u kojima linija ne vozi.</param>
internal sealed record RouteTimetableSheet(IRouteModel Route, IReadOnlyList<SheetDay> Days, IReadOnlyList<string> Idle);

/// <param name="Narrow">Smjerovi imaju malo vožnji, pa stoje jedan do drugog.</param>
internal sealed record SheetDay(string Name, DateOnly From, DateOnly To, bool Narrow, IReadOnlyList<SheetDirection> Directions);

/// <param name="Stops">Nazivi stanica redom; prva i zadnja su krajevi smjera.</param>
/// <param name="Blocks">Vožnje po blokovima od najviše <see cref="RouteTimetableSheetBuilder.Columns"/>.</param>
/// <param name="Variants">Slova vožnji koje ne voze do glavnog cilja smjera.</param>
internal sealed record SheetDirection(
    IReadOnlyList<string> Stops,
    IReadOnlyList<IReadOnlyList<SheetTrip>> Blocks,
    IReadOnlyList<SheetVariant> Variants,
    int TripCount)
{
    public string From => Stops[0];
    public string To => Stops[^1];
}

/// <param name="Mark">Slovo varijante ili null za vožnju do glavnog cilja.</param>
/// <param name="Times">Polazak (GTFS sekunde) za svaku stanicu smjera; null ako tu ne staje.</param>
internal sealed record SheetTrip(string? Mark, IReadOnlyList<int?> Times);

internal sealed record SheetVariant(string Mark, string Headsign);
