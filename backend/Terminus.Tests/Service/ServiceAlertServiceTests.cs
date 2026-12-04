using Terminus.Common.Exceptions;
using Terminus.Model;
using Terminus.Model.Common;
using Terminus.Model.Common.Enums;
using Terminus.Model.Common.Filters;
using Terminus.Service;
using Terminus.Tests.Fakes;

namespace Terminus.Tests.Service;

public class ServiceAlertServiceTests
{
    private static readonly DateTime Now = new(2026, 12, 10, 12, 0, 0, DateTimeKind.Utc);

    private static readonly AlertAgencyRef Agency = new(Guid.NewGuid(), "ZET", "ZET");
    private static readonly AlertRouteRef Route7 = Route("7", RouteType.Bus);
    private static readonly AlertRouteRef Route9 = Route("9", RouteType.Bus);
    private static readonly AlertRouteRef Tram2 = Route("2", RouteType.Tram);
    private static readonly AlertStopRef Trg = new(Guid.NewGuid(), "S1", "Trg", null);
    private static readonly AlertStopRef Kolodvor = new(Guid.NewGuid(), "S2", "Kolodvor", null);

    private readonly FakeServiceAlertRepository _repository = new();
    private readonly ServiceAlertService _service;

    public ServiceAlertServiceTests()
    {
        _repository.Agencies[Agency.Id] = Agency;
        foreach (var route in new[] { Route7, Route9, Tram2 })
        {
            _repository.Routes[route.Id] = route;
        }

        _repository.Stops[Trg.Id] = Trg;
        _repository.Stops[Kolodvor.Id] = Kolodvor;
        _repository.RoutesAtStop[Trg.Id] = [Route7.Id, Tram2.Id];
        _repository.RoutesAtStop[Kolodvor.Id] = [Route9.Id];

        _service = new ServiceAlertService(_repository, new FixedTimeProvider(Now));
    }

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Fact]
    public async Task CreateAsync_SavesDraftAndNormalizes()
    {
        var alert = Alert();
        alert.Status = AlertStatus.Published;
        alert.Texts = [Text(" HR ", "  Radovi na Trgu  ", url: "  ")];
        alert.Periods = [Period(Now.AddDays(2), null), Period(Now, Now.AddDays(1))];
        alert.Entities = [Selector(routeId: Route7.Id), Selector(routeId: Route7.Id)];

        var created = await _service.CreateAsync(alert, Ct);

        Assert.Equal(AlertStatus.Draft, created.Alert.Status);
        Assert.Equal(AlertState.Draft, created.State);
        Assert.Equal("hr", created.Alert.Texts[0].Language);
        Assert.Equal("Radovi na Trgu", created.Alert.Texts[0].Header);
        Assert.Null(created.Alert.Texts[0].Url);
        Assert.Equal(Now, created.Alert.Periods[0].Start);
        Assert.Single(created.Alert.Entities);
        Assert.Equal("7", created.References.Routes[Route7.Id].Code);
    }

    [Fact]
    public async Task CreateAsync_DraftNeedsOnlyText()
    {
        var alert = Alert();
        alert.Periods = [];
        alert.Entities = [];

        var created = await _service.CreateAsync(alert, Ct);

        Assert.Equal(AlertState.Draft, created.State);
    }

    [Fact]
    public async Task CreateAsync_RejectsInvalidContent()
    {
        var alert = Alert();
        alert.Texts = [Text("hr", ""), Text("hr", new string('x', 201), url: "ftp://x"), Text("xx-nepostoji-123", "A")];
        alert.Periods = [Period(Now, Now.AddHours(-1))];
        alert.Entities =
        [
            Selector(),
            Selector(stopId: Trg.Id, direction: TripDirection.Inbound),
            Selector(routeId: Guid.NewGuid())
        ];

        var ex = await Assert.ThrowsAsync<ValidationException>(() => _service.CreateAsync(alert, Ct));

        Assert.Contains("Texts[0].Header", ex.Errors.Keys);
        Assert.Contains("Texts[1].Language", ex.Errors.Keys);
        Assert.Contains("Texts[1].Header", ex.Errors.Keys);
        Assert.Contains("Texts[1].Url", ex.Errors.Keys);
        Assert.Contains("Texts[2].Language", ex.Errors.Keys);
        Assert.Contains("Periods[0].End", ex.Errors.Keys);
        Assert.Contains("Entities[0]", ex.Errors.Keys);
        Assert.Contains("Entities[1].DirectionId", ex.Errors.Keys);
        Assert.Contains("Entities[2].RouteId", ex.Errors.Keys);
    }

    [Fact]
    public async Task CreateAsync_RequiresText()
    {
        var alert = Alert();
        alert.Texts = [];

        var ex = await Assert.ThrowsAsync<ValidationException>(() => _service.CreateAsync(alert, Ct));

        Assert.Contains("Texts", ex.Errors.Keys);
    }

    [Fact]
    public async Task PublishAsync_RecordsWhoAndWhen()
    {
        var draft = await _service.CreateAsync(Alert(), Ct);

        var published = await _service.PublishAsync(draft.Alert.Id, "dispecer@example.com", Ct);

        Assert.Equal(AlertStatus.Published, published.Alert.Status);
        Assert.Equal(AlertState.Active, published.State);
        Assert.Equal(Now, published.Alert.PublishedAt);
        Assert.Equal("dispecer@example.com", published.Alert.PublishedBy);
    }

    [Fact]
    public async Task PublishAsync_RequiresSelectorAndPeriodThatHasNotEnded()
    {
        var alert = Alert();
        alert.Entities = [];
        alert.Periods = [Period(Now.AddDays(-3), Now.AddDays(-2))];
        var draft = await _service.CreateAsync(alert, Ct);

        var ex = await Assert.ThrowsAsync<ValidationException>(() => _service.PublishAsync(draft.Alert.Id, null, Ct));

        Assert.Contains("Entities", ex.Errors.Keys);
        Assert.Contains("Periods", ex.Errors.Keys);
    }

    [Fact]
    public async Task UpdateAsync_KeepsStatusAndKeepsPublishedAlertComplete()
    {
        var id = (await _service.CreateAsync(Alert(), Ct)).Alert.Id;
        await _service.PublishAsync(id, "a", Ct);

        var changed = Alert();
        changed.Texts = [Text("hr", "Novi naslov")];
        var updated = await _service.UpdateAsync(id, changed, Ct);

        Assert.Equal(AlertStatus.Published, updated.Alert.Status);
        Assert.Equal("a", updated.Alert.PublishedBy);
        Assert.Equal("Novi naslov", updated.Alert.Texts[0].Header);

        var empty = Alert();
        empty.Entities = [];
        var ex = await Assert.ThrowsAsync<ValidationException>(() => _service.UpdateAsync(id, empty, Ct));
        Assert.Contains("Entities", ex.Errors.Keys);
    }

    [Fact]
    public async Task UnpublishAsync_ReturnsToDraft()
    {
        var id = (await _service.CreateAsync(Alert(), Ct)).Alert.Id;
        await _service.PublishAsync(id, "a", Ct);

        var draft = await _service.UnpublishAsync(id, Ct);

        Assert.Equal(AlertState.Draft, draft.State);
        Assert.Null(draft.Alert.PublishedBy);
    }

    [Fact]
    public async Task EndAsync_EndsRunningPeriodsAndDropsFutureOnes()
    {
        var alert = Alert();
        alert.Periods =
        [
            Period(Now.AddDays(-5), Now.AddDays(-4)),
            Period(Now.AddHours(-2), null),
            Period(Now.AddDays(3), Now.AddDays(4))
        ];
        var id = (await _service.CreateAsync(alert, Ct)).Alert.Id;
        await _service.PublishAsync(id, "a", Ct);

        var ended = await _service.EndAsync(id, Ct);

        Assert.Equal(AlertState.Ended, ended.State);
        Assert.Equal(2, ended.Alert.Periods.Count);
        Assert.Equal(Now.AddDays(-4), ended.Alert.Periods[0].End);
        Assert.Equal(Now, ended.Alert.Periods[1].End);
    }

    [Fact]
    public async Task EndAsync_RejectsAlertThatIsNotRunning()
    {
        var alert = Alert();
        alert.Periods = [Period(Now.AddDays(1), null)];
        var id = (await _service.CreateAsync(alert, Ct)).Alert.Id;
        await _service.PublishAsync(id, "a", Ct);

        await Assert.ThrowsAsync<UnprocessableException>(() => _service.EndAsync(id, Ct));
    }

    [Fact]
    public async Task DuplicateAsync_CopiesAsDraftWithoutEndedPeriods()
    {
        var alert = Alert();
        alert.Periods = [Period(Now.AddDays(-5), Now.AddDays(-4)), Period(Now.AddDays(1), null)];
        var id = (await _service.CreateAsync(alert, Ct)).Alert.Id;
        await _service.PublishAsync(id, "a", Ct);

        var copy = await _service.DuplicateAsync(id, Ct);

        Assert.NotEqual(id, copy.Alert.Id);
        Assert.Equal(AlertState.Draft, copy.State);
        Assert.Single(copy.Alert.Periods);
        Assert.Equal(2, _repository.Alerts.Count);
    }

    [Fact]
    public async Task FindAsync_ComputesState()
    {
        await PublishedAsync(Period(Now.AddHours(-1), null));
        await PublishedAsync(Period(Now.AddDays(1), null));
        await PublishedAsync(Period(Now.AddDays(-2), Now.AddDays(-1)));
        await _service.CreateAsync(Alert(), Ct);

        var counts = await _service.CountAsync(Ct);
        var upcoming = await _service.FindAsync(new ServiceAlertFilter { State = AlertState.Upcoming }, Ct);

        Assert.Equal(new ServiceAlertCounts(Draft: 1, Active: 1, Upcoming: 1, Ended: 1), counts);
        Assert.Equal(AlertState.Upcoming, Assert.Single(upcoming.Items).State);
    }

    [Fact]
    public async Task GetCurrentAsync_ForStopMatchesStopRoutesThroughItAndNetwork()
    {
        var atStop = await PublishedAsync(Period(Now.AddHours(-1), null), Selector(stopId: Trg.Id));
        var routeThrough = await PublishedAsync(Period(Now.AddHours(-1), null), Selector(routeId: Route7.Id));
        var trams = await PublishedAsync(Period(Now.AddHours(-1), null), Selector(routeType: RouteType.Tram));
        var network = await PublishedAsync(Period(Now.AddHours(-1), null), Selector(agencyId: Agency.Id));
        await PublishedAsync(Period(Now.AddHours(-1), null), Selector(routeId: Route9.Id));
        await PublishedAsync(Period(Now.AddHours(-1), null), Selector(routeId: Route7.Id, stopId: Kolodvor.Id));
        await PublishedAsync(Period(Now.AddDays(1), null), Selector(stopId: Trg.Id));

        var alerts = await _service.GetCurrentAsync("S1", null, null, Ct);

        Assert.Equal(
            new[] { atStop, routeThrough, trams, network }.Order(),
            alerts.Select(a => a.Id).Order());
    }

    [Fact]
    public async Task GetCurrentAsync_ForRouteIgnoresStopOnlySelectors()
    {
        var route = await PublishedAsync(Period(Now.AddHours(-1), null), Selector(routeId: Route7.Id, stopId: Kolodvor.Id));
        await PublishedAsync(Period(Now.AddHours(-1), null), Selector(stopId: Trg.Id));
        await PublishedAsync(Period(Now.AddHours(-1), null), Selector(routeType: RouteType.Tram));

        var alerts = await _service.GetCurrentAsync(null, "7", null, Ct);

        Assert.Equal(route, Assert.Single(alerts).Id);
        Assert.Equal("7", Assert.Single(alerts[0].Routes).Code);
        Assert.Equal(Kolodvor.Id, Assert.Single(alerts[0].Stops).Id);
        var target = Assert.Single(alerts[0].Targets);
        Assert.Equal((Route7.Id, Kolodvor.Id), (target.RouteId, target.StopId));
    }

    [Fact]
    public async Task GetCurrentAsync_PicksLanguageAndRunningPeriod()
    {
        var alert = Alert();
        alert.Texts = [Text("hr", "Radovi"), Text("en", "Works")];
        alert.Periods = [Period(Now.AddDays(-3), Now.AddDays(-2)), Period(Now.AddHours(-1), Now.AddHours(5))];
        var id = (await _service.CreateAsync(alert, Ct)).Alert.Id;
        await _service.PublishAsync(id, "a", Ct);

        var english = Assert.Single(await _service.GetCurrentAsync(null, null, "en-GB", Ct));
        var fallback = Assert.Single(await _service.GetCurrentAsync(null, null, "de", Ct));

        Assert.Equal("Works", english.Header);
        Assert.Equal("Radovi", fallback.Header);
        Assert.Equal(Now.AddHours(5), english.End);
    }

    [Fact]
    public async Task GetCurrentAsync_UnknownStopIsNotFound()
    {
        await Assert.ThrowsAsync<NotFoundException>(() => _service.GetCurrentAsync("nema", null, null, Ct));
    }

    private async Task<Guid> PublishedAsync(ServiceAlertPeriodModel period, ServiceAlertEntityModel? selector = null)
    {
        var alert = Alert();
        alert.Periods = [period];
        alert.Entities = [selector ?? Selector(routeId: Route7.Id)];
        var id = (await _service.CreateAsync(alert, Ct)).Alert.Id;

        // Završena razdoblja ne mogu se objaviti, pa se status postavlja izravno.
        var saved = _repository.Alerts.Single(a => a.Id == id);
        saved.Status = AlertStatus.Published;
        saved.PublishedAt = Now;
        return id;
    }

    private static ServiceAlertModel Alert() => new()
    {
        Cause = AlertCause.Construction,
        Effect = AlertEffect.Detour,
        Severity = AlertSeverity.Warning,
        Texts = [Text("hr", "Radovi na Trgu")],
        Periods = [Period(Now.AddHours(-1), Now.AddDays(2))],
        Entities = [Selector(routeId: Route7.Id)]
    };

    private static ServiceAlertTextModel Text(string language, string header, string? url = null) => new()
    {
        Language = language,
        Header = header,
        Url = url
    };

    private static ServiceAlertPeriodModel Period(DateTime start, DateTime? end) => new() { Start = start, End = end };

    private static ServiceAlertEntityModel Selector(
        Guid? agencyId = null,
        Guid? routeId = null,
        RouteType? routeType = null,
        TripDirection? direction = null,
        Guid? stopId = null) => new()
    {
        AgencyId = agencyId,
        RouteId = routeId,
        RouteType = routeType,
        DirectionId = direction,
        StopId = stopId
    };

    private static AlertRouteRef Route(string code, RouteType type) =>
        new(Guid.NewGuid(), code, code, $"Linija {code}", "FF0000", "FFFFFF", type, Agency.Id);
}
