using Terminus.Model;
using Terminus.Model.Common;
using Terminus.Model.Common.Enums;
using Terminus.Service.Alerts;
using TransitRealtime;

namespace Terminus.Tests.Service;

public class ServiceAlertFeedBuilderTests
{
    private static readonly DateTime Now = new(2026, 12, 10, 12, 0, 0, DateTimeKind.Utc);

    private static readonly AlertAgencyRef Agency = new(Guid.NewGuid(), "ZET", "ZET");
    private static readonly AlertRouteRef Route7 = new(Guid.NewGuid(), "R7", "7", null, null, null, RouteType.Bus, Agency.Id);
    private static readonly AlertStopRef Trg = new(Guid.NewGuid(), "S1", "Trg", null);

    private static readonly AlertReferences References = new(
        new Dictionary<Guid, AlertAgencyRef> { [Agency.Id] = Agency },
        new Dictionary<Guid, AlertRouteRef> { [Route7.Id] = Route7 },
        new Dictionary<Guid, AlertStopRef> { [Trg.Id] = Trg });

    [Fact]
    public void Build_WritesFullDatasetThatDecodes()
    {
        var alert = AlertModel();

        var bytes = ServiceAlertFeedBuilder.ToBytes(ServiceAlertFeedBuilder.Build([alert], References, Now));
        var feed = FeedMessage.Parser.ParseFrom(bytes);

        Assert.Equal("2.0", feed.Header.GtfsRealtimeVersion);
        Assert.Equal(FeedHeader.Types.Incrementality.FullDataset, feed.Header.Incrementality);
        Assert.Equal(1796904000UL, feed.Header.Timestamp);

        var entity = Assert.Single(feed.Entity);
        Assert.Equal(alert.Id.ToString(), entity.Id);

        var message = entity.Alert;
        Assert.Equal(Alert.Types.Cause.Construction, message.Cause);
        Assert.Equal(Alert.Types.Effect.Detour, message.Effect);
        Assert.Equal(Alert.Types.SeverityLevel.Warning, message.SeverityLevel);
        Assert.Equal(["hr", "en"], message.HeaderText.Translation.Select(t => t.Language));
        Assert.Equal("Radovi", message.HeaderText.Translation[0].Text);

        // Opis postoji samo na hrvatskom, pa ima samo taj prijevod.
        Assert.Equal("Obilazak", Assert.Single(message.DescriptionText.Translation).Text);
        Assert.Null(message.Url);

#pragma warning disable CS0612
        var active = Assert.Single(message.ActivePeriod);
#pragma warning restore CS0612
        var impact = Assert.Single(message.ImpactPeriod);
        Assert.Equal(1796900400UL, active.Start);
        Assert.False(active.HasEnd);
        Assert.Equal(active, impact);

        Assert.Collection(
            message.InformedEntity,
            e =>
            {
                Assert.Equal("R7", e.RouteId);
                Assert.Equal(1U, e.DirectionId);
                Assert.Equal("S1", e.StopId);
                Assert.False(e.HasAgencyId);
            },
            e =>
            {
                Assert.Equal("ZET", e.AgencyId);
                Assert.Equal(3, e.RouteType);
            });
    }

    [Fact]
    public void Build_LeavesUnknownValuesOut()
    {
        var alert = AlertModel();
        alert.Cause = AlertCause.UnknownCause;
        alert.Effect = AlertEffect.UnknownEffect;
        alert.Severity = AlertSeverity.UnknownSeverity;

        var message = Assert.Single(ServiceAlertFeedBuilder.Build([alert], References, Now).Entity).Alert;

        Assert.False(message.HasCause);
        Assert.False(message.HasEffect);
        Assert.False(message.HasSeverityLevel);
    }

    [Fact]
    public void Build_SkipsAlertWhoseSelectorsPointToNothing()
    {
        var alert = AlertModel();
        alert.Entities = [new ServiceAlertEntityModel { RouteId = Guid.NewGuid() }];

        var feed = ServiceAlertFeedBuilder.Build([alert], References, Now);

        Assert.Empty(feed.Entity);
    }

    [Fact]
    public void ToJson_UsesFieldNames()
    {
        var json = ServiceAlertFeedBuilder.ToJson(ServiceAlertFeedBuilder.Build([AlertModel()], References, Now));

        Assert.Contains("\"gtfsRealtimeVersion\": \"2.0\"", json);
        Assert.Contains("\"routeId\": \"R7\"", json);
        Assert.Contains("\"CONSTRUCTION\"", json);
    }

    private static ServiceAlertModel AlertModel() => new()
    {
        Id = Guid.NewGuid(),
        Status = AlertStatus.Published,
        Cause = AlertCause.Construction,
        Effect = AlertEffect.Detour,
        Severity = AlertSeverity.Warning,
        Texts =
        [
            new ServiceAlertTextModel { Language = "hr", Header = "Radovi", Description = "Obilazak" },
            new ServiceAlertTextModel { Language = "en", Header = "Works" }
        ],
        Periods = [new ServiceAlertPeriodModel { Start = Now.AddHours(-1) }],
        Entities =
        [
            new ServiceAlertEntityModel { RouteId = Route7.Id, DirectionId = TripDirection.Inbound, StopId = Trg.Id },
            new ServiceAlertEntityModel { AgencyId = Agency.Id, RouteType = RouteType.Bus }
        ]
    };
}
