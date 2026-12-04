using Terminus.Common.Exceptions;
using Terminus.Model;
using Terminus.Model.Common;
using Terminus.Model.Common.Enums;
using Terminus.Service;
using Terminus.Service.Common;
using Terminus.Service.Pdf;
using Terminus.Tests.Fakes;

namespace Terminus.Tests.Service;

public class RouteTimetablePdfServiceTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 23, 8, 0, 0, TimeSpan.FromHours(1));

    private readonly FakeTimetableRepository _timetable = new();
    private readonly FakeRouteRepository _routes = new();
    private readonly FakeDepartureRepository _departures = new();
    private readonly List<IStopModel> _stops = [];

    private readonly RouteModel _route = new() { Id = Guid.NewGuid(), Code = "1", ShortName = "1", LongName = "Novo naselje – Bolnica", Color = "D32F2F" };
    private readonly ServiceCalendarModel _workdays;
    private readonly ServiceCalendarModel _saturday;
    private readonly ServiceCalendarModel _sunday;
    private readonly StopModel _a, _b, _c, _d;

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    public RouteTimetablePdfServiceTests()
    {
        _routes.Routes.Add(_route);
        _timetable.Routes.Add(_route);

        // Namjerno ne redom dana, da se vidi poredak.
        _sunday = Calendar("Nedjelja", sunday: true);
        _saturday = Calendar("Subota", saturday: true);
        _workdays = Calendar("Radni dan", workdays: true);
        _departures.Calendars.AddRange([_sunday, _saturday, _workdays]);

        _a = AddStop("Novo naselje");
        _b = AddStop("Selo");
        _c = AddStop("Centar");
        _d = AddStop("Bolnica");
    }

    private RouteTimetablePdfService Service =>
        new(_routes, _departures, new TimetableService(_timetable, _routes, new FakeStopRepository(_stops), _departures), null!);

    [Fact]
    public async Task GetSheetAsync_OrdersDaysAndListsIdleOnes()
    {
        AddTrip(_saturday, TripDirection.Outbound, "Bolnica", (_a, "09:00"), (_d, "09:15"));
        AddTrip(_workdays, TripDirection.Outbound, "Bolnica", (_a, "07:00"), (_d, "07:20"));

        var sheet = await Service.GetSheetAsync(_route.Id, Now, Ct);

        Assert.Equal(["Radni dan", "Subota"], sheet.Days.Select(d => d.Name));
        Assert.Equal(["Nedjelja"], sheet.Idle);
    }

    [Fact]
    public async Task GetSheetAsync_FewTripsPerDirection_PutsDirectionsSideBySide()
    {
        AddTrip(_workdays, TripDirection.Outbound, "Bolnica", (_a, "07:00"), (_d, "07:20"));
        AddTrip(_workdays, TripDirection.Inbound, "Novo naselje", (_d, "08:00"), (_a, "08:20"));

        var day = (await Service.GetSheetAsync(_route.Id, Now, Ct)).Days.Single();

        Assert.True(day.Narrow);
        Assert.Equal(["Novo naselje → Bolnica", "Bolnica → Novo naselje"], day.Directions.Select(d => $"{d.From} → {d.To}"));
    }

    [Fact]
    public async Task GetSheetAsync_MarksVariantsAndStopsWithoutService()
    {
        AddTrip(_workdays, TripDirection.Outbound, "Bolnica", (_a, "07:00"), (_c, "07:10"), (_d, "07:20"));
        AddTrip(_workdays, TripDirection.Outbound, "Selo – Bolnica", (_a, "06:00"), (_b, "06:05"), (_c, "06:10"), (_d, "06:20"));
        AddTrip(_workdays, TripDirection.Outbound, "Bolnica", (_a, "08:00"), (_c, "08:10"), (_d, "08:20"));

        var direction = (await Service.GetSheetAsync(_route.Id, Now, Ct)).Days.Single().Directions.Single();

        Assert.Equal(["Novo naselje", "Selo", "Centar", "Bolnica"], direction.Stops);
        var trips = direction.Blocks.Single();
        Assert.Equal(["a", null, null], trips.Select(t => t.Mark));
        Assert.Equal([7 * 3600, null, 7 * 3600 + 600, 7 * 3600 + 1200], trips[1].Times);
        Assert.Equal(new SheetVariant("a", "Selo – Bolnica"), direction.Variants.Single());
    }

    [Fact]
    public async Task GetSheetAsync_ManyTrips_SplitsIntoBlocks()
    {
        for (var i = 0; i < 20; i++)
        {
            AddTrip(_workdays, TripDirection.Outbound, "Bolnica", (_a, $"{5 + i}:00"), (_d, $"{5 + i}:20"));
        }

        var day = (await Service.GetSheetAsync(_route.Id, Now, Ct)).Days.Single();

        Assert.False(day.Narrow);
        Assert.Equal([RouteTimetableSheetBuilder.Columns, 2], day.Directions.Single().Blocks.Select(b => b.Count));
    }

    [Fact]
    public async Task GetSheetAsync_SkipsCalendarsThatEnded()
    {
        var past = Calendar("Ljeto", workdays: true);
        past.EndDate = new DateOnly(2026, 9, 1);
        _departures.Calendars.Add(past);
        AddTrip(past, TripDirection.Outbound, "Bolnica", (_a, "07:00"), (_d, "07:20"));
        AddTrip(_workdays, TripDirection.Outbound, "Bolnica", (_a, "07:00"), (_d, "07:20"));

        var sheet = await Service.GetSheetAsync(_route.Id, Now, Ct);

        Assert.Equal(["Radni dan"], sheet.Days.Select(d => d.Name));
    }

    [Fact]
    public async Task GetSheetAsync_NoTrips_Throws422()
    {
        await Assert.ThrowsAsync<UnprocessableException>(() => Service.GetSheetAsync(_route.Id, Now, Ct));
    }

    [Fact]
    public async Task Generate_ProducesPdf()
    {
        for (var i = 0; i < 25; i++)
        {
            // Svaka peta vožnja ide preko sela, ostale tamo ne staju.
            (StopModel, string)[] via = i % 5 == 0 ? [(_b, $"{4 + i / 2}:{i % 2 * 30 + 5:00}")] : [];
            AddTrip(_workdays, TripDirection.Outbound, i % 5 == 0 ? "Selo – Bolnica" : "Bolnica", [(_a, $"{4 + i / 2}:{i % 2 * 30:00}"), .. via, (_d, $"{4 + i / 2}:{i % 2 * 30 + 20:00}")]);
            AddTrip(_workdays, TripDirection.Inbound, "Novo naselje", (_d, $"{4 + i / 2}:{i % 2 * 30 + 10:00}"), (_c, $"{4 + i / 2}:{i % 2 * 30 + 15:00}"), (_a, $"{4 + i / 2}:{i % 2 * 30 + 29:00}"));
        }
        AddTrip(_saturday, TripDirection.Outbound, "Bolnica", (_a, "09:00"), (_d, "09:15"));
        AddTrip(_saturday, TripDirection.Inbound, "Novo naselje", (_d, "10:00"), (_a, "10:15"));

        var sheet = await Service.GetSheetAsync(_route.Id, Now, Ct);
        var pdf = RouteTimetableDocument.Generate(sheet, "Prijevoznik d.o.o.");

        Assert.Equal("%PDF"u8.ToArray(), pdf[..4]);
    }

    private StopModel AddStop(string name)
    {
        var stop = new StopModel { Id = Guid.NewGuid(), Code = name, Name = name };
        _stops.Add(stop);
        return stop;
    }

    private void AddTrip(
        ServiceCalendarModel calendar,
        TripDirection? direction,
        string? headsign,
        params (StopModel Stop, string Time)[] stops)
    {
        var trip = new TripModel
        {
            Id = Guid.NewGuid(),
            RouteId = _route.Id,
            ServiceCalendarId = calendar.Id,
            Code = $"T{_timetable.Trips.Count + 1}",
            DirectionId = direction,
            Headsign = headsign
        };

        var stopTimes = stops
            .Select((s, i) =>
            {
                var parts = s.Time.Split(':');
                var seconds = int.Parse(parts[0]) * 3600 + int.Parse(parts[1]) * 60;
                return (IStopTimeModel)new StopTimeModel
                {
                    TripId = trip.Id,
                    StopSequence = i + 1,
                    StopId = s.Stop.Id,
                    ArrivalTime = seconds,
                    DepartureTime = seconds,
                    Timepoint = true
                };
            })
            .ToList();

        _timetable.Trips.Add(new TripStopTimes(trip, stopTimes));
    }

    private static ServiceCalendarModel Calendar(string name, bool workdays = false, bool saturday = false, bool sunday = false) => new()
    {
        Id = Guid.NewGuid(),
        Code = name,
        Name = name,
        Monday = workdays,
        Tuesday = workdays,
        Wednesday = workdays,
        Thursday = workdays,
        Friday = workdays,
        Saturday = saturday,
        Sunday = sunday,
        StartDate = new DateOnly(2026, 1, 1),
        EndDate = new DateOnly(2026, 12, 31)
    };
}
