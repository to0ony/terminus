using Google.Protobuf;
using Terminus.Model.Common;
using TransitRealtime;
using AlertCause = Terminus.Model.Common.Enums.AlertCause;
using AlertEffect = Terminus.Model.Common.Enums.AlertEffect;
using AlertSeverity = Terminus.Model.Common.Enums.AlertSeverity;

namespace Terminus.Service.Alerts;

/// <summary>
/// Slaže GTFS-RT FeedMessage (FULL_DATASET) od obavijesti. Selektori se pišu
/// šiframa iz statičkog feeda (agency_id, route_id, stop_id), kao i izvoz GTFS-a.
/// </summary>
internal static class ServiceAlertFeedBuilder
{
    public const string RealtimeVersion = "2.0";

    private static readonly JsonFormatter Json = new(JsonFormatter.Settings.Default.WithIndentation());

    public static FeedMessage Build(IReadOnlyList<IServiceAlertModel> alerts, AlertReferences references, DateTime now)
    {
        var feed = new FeedMessage
        {
            Header = new FeedHeader
            {
                GtfsRealtimeVersion = RealtimeVersion,
                Incrementality = FeedHeader.Types.Incrementality.FullDataset,
                Timestamp = UnixSeconds(now)
            }
        };

        foreach (var alert in alerts)
        {
            var message = ToAlert(alert, references);

            // Specifikacija traži barem jedan selektor; obavijest kojoj su obrisane sve
            // linije i stanice ne objavljuje se.
            if (message.InformedEntity.Count == 0 || alert.Texts.Count == 0)
            {
                continue;
            }

            feed.Entity.Add(new FeedEntity { Id = alert.Id.ToString(), Alert = message });
        }

        return feed;
    }

    public static byte[] ToBytes(FeedMessage feed) => feed.ToByteArray();

    public static string ToJson(FeedMessage feed) => Json.Format(feed);

    private static Alert ToAlert(IServiceAlertModel alert, AlertReferences references)
    {
        var message = new Alert
        {
            Cause = (Alert.Types.Cause)(int)alert.Cause,
            Effect = (Alert.Types.Effect)(int)alert.Effect,
            SeverityLevel = (Alert.Types.SeverityLevel)(int)alert.Severity,
            HeaderText = Translated(alert.Texts.Select(t => (t.Language, (string?)t.Header)))
        };

        if (alert.Cause == AlertCause.UnknownCause)
        {
            message.ClearCause();
        }

        if (alert.Effect == AlertEffect.UnknownEffect)
        {
            message.ClearEffect();
        }

        if (alert.Severity == AlertSeverity.UnknownSeverity)
        {
            message.ClearSeverityLevel();
        }

        if (alert.Texts.Any(t => t.Description is not null))
        {
            message.DescriptionText = Translated(alert.Texts.Select(t => (t.Language, t.Description)));
        }

        if (alert.Texts.Any(t => t.Url is not null))
        {
            message.Url = Translated(alert.Texts.Select(t => (t.Language, t.Url)));
        }

        foreach (var period in alert.Periods)
        {
            // active_period je zastario, ali ga potrošači (Google, Transit) još čitaju;
            // impact_period je njegova zamjena u novijoj specifikaciji.
#pragma warning disable CS0612
            message.ActivePeriod.Add(Range(period));
#pragma warning restore CS0612
            message.ImpactPeriod.Add(Range(period));
        }

        foreach (var selector in alert.Entities)
        {
            if (ToSelector(selector, references) is { } entity)
            {
                message.InformedEntity.Add(entity);
            }
        }

        return message;
    }

    /// <returns>null ako nešto na što selektor pokazuje više ne postoji.</returns>
    private static EntitySelector? ToSelector(IServiceAlertEntityModel selector, AlertReferences references)
    {
        var entity = new EntitySelector();

        if (selector.AgencyId is Guid agencyId)
        {
            if (!references.Agencies.TryGetValue(agencyId, out var agency))
            {
                return null;
            }

            entity.AgencyId = agency.Code;
        }

        if (selector.RouteId is Guid routeId)
        {
            if (!references.Routes.TryGetValue(routeId, out var route))
            {
                return null;
            }

            entity.RouteId = route.Code;
        }

        if (selector.StopId is Guid stopId)
        {
            if (!references.Stops.TryGetValue(stopId, out var stop))
            {
                return null;
            }

            entity.StopId = stop.Code;
        }

        if (selector.RouteType is { } routeType)
        {
            entity.RouteType = (int)routeType;
        }

        if (selector.DirectionId is { } direction)
        {
            entity.DirectionId = (uint)direction;
        }

        return entity;
    }

    private static TimeRange Range(IServiceAlertPeriodModel period)
    {
        var range = new TimeRange { Start = UnixSeconds(period.Start) };
        if (period.End is { } end)
        {
            range.End = UnixSeconds(end);
        }

        return range;
    }

    private static TranslatedString Translated(IEnumerable<(string Language, string? Text)> texts)
    {
        var translated = new TranslatedString();
        foreach (var (language, text) in texts)
        {
            if (text is not null)
            {
                translated.Translation.Add(new TranslatedString.Types.Translation { Text = text, Language = language });
            }
        }

        return translated;
    }

    private static ulong UnixSeconds(DateTime value) =>
        (ulong)new DateTimeOffset(DateTime.SpecifyKind(value, DateTimeKind.Utc)).ToUnixTimeSeconds();
}
