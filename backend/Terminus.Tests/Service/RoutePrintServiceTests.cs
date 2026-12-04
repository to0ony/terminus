using Terminus.Common.Exceptions;
using Terminus.Model;
using Terminus.Model.Common;
using Terminus.Model.Common.Enums;
using Terminus.Service;
using Terminus.Service.Common;
using Terminus.Tests.Fakes;

namespace Terminus.Tests.Service;

public class RoutePrintServiceTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 23, 8, 0, 0, TimeSpan.FromHours(1));

    private static readonly RouteDiagramPdfOptions DiagramOptions = new(PaperSize.A4, TimetableLanguage.Hr);

    private readonly FakeTimetableRepository _timetable = new();
    private readonly FakeRouteRepository _routes = new();
    private readonly FakeDepartureRepository _departures = new();
    private readonly FakeRouteVariantRepository _variants = new();
    private readonly FakeSettingsRepository _settings = new();
    private readonly List<IStopModel> _stops = [];

    private readonly ServiceCalendarModel _workdays = new()
    {
        Id = Guid.NewGuid(),
        Code = "RD",
        Name = "Radni dan",
        Monday = true,
        Tuesday = true,
        Wednesday = true,
        Thursday = true,
        Friday = true,
        StartDate = new DateOnly(2026, 1, 1),
        EndDate = new DateOnly(2026, 12, 31)
    };

    private readonly StopModel _a, _b;

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    public RoutePrintServiceTests()
    {
        _departures.Calendars.Add(_workdays);
        _a = AddStop("Centar");
        _b = AddStop("Bolnica");
    }

    private SettingsService Settings => new(_settings, new FakeAgencyRepository(), new FixedTimeProvider(Now));

    private TimetableService Timetable => new(_timetable, _routes, new FakeStopRepository(_stops), _departures);

    private RouteTimetablePdfService TimetablePdf => new(_routes, _departures, Timetable, Settings);

    private RoutePrintService Service => new(
        _routes,
        TimetablePdf,
        new RouteDiagramService(_routes, _variants, new FakeStopRepository(_stops), _departures, Timetable, Settings));

    [Fact]
    public async Task GetPdfAsync_SkipsRoutesWithoutTrips()
    {
        var running = AddRoute("1");
        var idle = AddRoute("2");
        AddTrip(running);

        var pdf = await Service.GetPdfAsync([running.Id, idle.Id], new RoutePrintOptions(true, false, DiagramOptions), Now, Ct);

        Assert.Equal("%PDF"u8.ToArray(), pdf.Content[..4]);
        Assert.Equal(["2"], pdf.Skipped);
        Assert.Equal("vozni-red-linija-1.pdf", pdf.FileName);
    }

    [Fact]
    public async Task GetPdfAsync_TimetableAndDiagram_NamesFileByCount()
    {
        var first = AddRoute("1");
        var second = AddRoute("2");
        AddTrip(first);
        AddTrip(second);
        AddVariant(second);

        var pdf = await Service.GetPdfAsync([first.Id, second.Id], new RoutePrintOptions(true, true, DiagramOptions), Now, Ct);

        Assert.Empty(pdf.Skipped);
        Assert.Equal("linije-2.pdf", pdf.FileName);
    }

    [Fact]
    public async Task GetPdfAsync_WithLogo_PrintsIt()
    {
        var route = AddRoute("1");
        AddTrip(route);
        _settings.Settings = new SettingsModel { PdfLogoEnabled = true };
        _settings.Logo = new InstanceLogo(
            """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40"><rect width="120" height="40" fill="#1565C0"/></svg>"""u8.ToArray(),
            "image/svg+xml",
            new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc));

        var pdf = await Service.GetPdfAsync([route.Id], new RoutePrintOptions(true, false, DiagramOptions), Now, Ct);

        Assert.Equal("%PDF"u8.ToArray(), pdf.Content[..4]);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task LookAsync_UsesLogoOnlyWhenEnabledForPdf(bool enabled)
    {
        _settings.Settings = new SettingsModel { PdfLogoEnabled = enabled };
        _settings.Logo = new InstanceLogo([0x89, 0x50, 0x4E, 0x47], "image/png", new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc));

        var (_, logo) = await TimetablePdf.LookAsync(Ct);

        Assert.Equal(enabled, logo is not null);
    }

    [Fact]
    public async Task GetPdfAsync_NothingToPrint_Throws422()
    {
        var route = AddRoute("1");
        AddTrip(route);

        // Linija ima vožnje, ali nema varijantu sa stanicama za shemu.
        await Assert.ThrowsAsync<UnprocessableException>(() =>
            Service.GetPdfAsync([route.Id], new RoutePrintOptions(false, true, DiagramOptions), Now, Ct));
    }

    [Fact]
    public async Task GetPdfAsync_NothingChosen_ThrowsValidation()
    {
        var route = AddRoute("1");

        await Assert.ThrowsAsync<ValidationException>(() =>
            Service.GetPdfAsync([route.Id], new RoutePrintOptions(false, false, DiagramOptions), Now, Ct));
    }

    [Fact]
    public async Task GetPdfAsync_UnknownRoute_Throws404()
    {
        await Assert.ThrowsAsync<NotFoundException>(() =>
            Service.GetPdfAsync([Guid.NewGuid()], new RoutePrintOptions(true, false, DiagramOptions), Now, Ct));
    }

    private RouteModel AddRoute(string number)
    {
        var route = new RouteModel { Id = Guid.NewGuid(), Code = number, ShortName = number };
        _routes.Routes.Add(route);
        _timetable.Routes.Add(route);
        return route;
    }

    private StopModel AddStop(string name)
    {
        var stop = new StopModel { Id = Guid.NewGuid(), Code = name, Name = name };
        _stops.Add(stop);
        return stop;
    }

    private void AddVariant(RouteModel route) =>
        _variants.Variants.Add(new RouteVariantModel
        {
            Id = Guid.NewGuid(),
            RouteId = route.Id,
            Name = "Glavna",
            DirectionId = TripDirection.Outbound,
            Headsign = "Bolnica",
            Stops = [new VariantStop(_a.Id, 0, 0), new VariantStop(_b.Id, 600, 0)]
        });

    private void AddTrip(RouteModel route)
    {
        var trip = new TripModel
        {
            Id = Guid.NewGuid(),
            RouteId = route.Id,
            ServiceCalendarId = _workdays.Id,
            Code = $"T{_timetable.Trips.Count + 1}",
            DirectionId = TripDirection.Outbound,
            Headsign = "Bolnica"
        };
        IStopTimeModel[] stopTimes =
        [
            new StopTimeModel { TripId = trip.Id, StopSequence = 1, StopId = _a.Id, ArrivalTime = 7 * 3600, DepartureTime = 7 * 3600, Timepoint = true },
            new StopTimeModel { TripId = trip.Id, StopSequence = 2, StopId = _b.Id, ArrivalTime = 7 * 3600 + 600, DepartureTime = 7 * 3600 + 600, Timepoint = true }
        ];
        _timetable.Trips.Add(new TripStopTimes(trip, stopTimes));
    }
}
