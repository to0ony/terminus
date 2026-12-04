using Terminus.Model;
using Terminus.Model.Common;
using Terminus.Model.Common.Filters;
using Terminus.Service.Common;

namespace Terminus.WebApi.Contracts.Alerts;

public static class ServiceAlertMappings
{
    // Language, Header i Start su [Required], pa ih je model binding već provjerio.
    public static IServiceAlertModel ToModel(this ServiceAlertRequest request) => new ServiceAlertModel
    {
        Cause = request.Cause,
        Effect = request.Effect,
        Severity = request.Severity,
        Texts = request.Texts
            .Select(t => (IServiceAlertTextModel)new ServiceAlertTextModel
            {
                Language = t.Language!,
                Header = t.Header!,
                Description = t.Description,
                Url = t.Url
            })
            .ToList(),
        Periods = request.Periods
            .Select(p => (IServiceAlertPeriodModel)new ServiceAlertPeriodModel
            {
                Start = p.Start!.Value.UtcDateTime,
                End = p.End?.UtcDateTime
            })
            .ToList(),
        Entities = request.Entities
            .Select(e => (IServiceAlertEntityModel)new ServiceAlertEntityModel
            {
                AgencyId = e.AgencyId,
                RouteId = e.RouteId,
                RouteType = e.RouteType,
                DirectionId = e.DirectionId,
                StopId = e.StopId
            })
            .ToList()
    };

    public static ServiceAlertResponse ToResponse(this ServiceAlertView view)
    {
        var (alert, state, references) = view;
        return new ServiceAlertResponse(
            alert.Id,
            alert.Status,
            state,
            alert.Cause,
            alert.Effect,
            alert.Severity,
            alert.Texts.Select(t => new ServiceAlertTextResponse(t.Language, t.Header, t.Description, t.Url)).ToList(),
            alert.Periods.Select(p => new ServiceAlertPeriodResponse(p.Start, p.End)).ToList(),
            alert.Entities
                .Select(e => new ServiceAlertEntityResponse(
                    e.AgencyId,
                    e.RouteId,
                    e.RouteType,
                    e.DirectionId,
                    e.StopId,
                    e.AgencyId is Guid agencyId && references.Agencies.TryGetValue(agencyId, out var agency)
                        ? new AlertAgencyResponse(agency.Id, agency.Code, agency.Name)
                        : null,
                    e.RouteId is Guid routeId && references.Routes.TryGetValue(routeId, out var route)
                        ? route.ToResponse()
                        : null,
                    e.StopId is Guid stopId && references.Stops.TryGetValue(stopId, out var stop)
                        ? stop.ToResponse()
                        : null))
                .ToList(),
            alert.PublishedAt,
            alert.PublishedBy,
            alert.CreatedAt,
            alert.UpdatedAt);
    }

    public static ServiceAlertCountsResponse ToResponse(this ServiceAlertCounts counts) =>
        new(counts.Draft, counts.Active, counts.Upcoming, counts.Ended);

    public static PublicAlertResponse ToResponse(this PublicAlert alert) => new(
        alert.Id,
        alert.Cause,
        alert.Effect,
        alert.Severity,
        alert.Language,
        alert.Header,
        alert.Description,
        alert.Url,
        alert.Start,
        alert.End,
        alert.Routes.Select(r => r.ToResponse()).ToList(),
        alert.Targets.Select(e => new PublicAlertTargetResponse(e.AgencyId, e.RouteId, e.RouteType, e.DirectionId, e.StopId)).ToList(),
        alert.Stops.Select(s => s.ToResponse()).ToList());

    public static ServiceAlertFilter ToFilter(this ServiceAlertListQuery query) => new()
    {
        Search = query.Search,
        State = query.State,
        RouteId = query.RouteId,
        StopId = query.StopId,
        Page = query.Page,
        PageSize = query.PageSize
    };

    private static AlertRouteResponse ToResponse(this AlertRouteRef route) => new(
        route.Id, route.Code, route.ShortName, route.LongName, route.Color, route.TextColor, route.RouteType);

    private static AlertStopResponse ToResponse(this AlertStopRef stop) => new(
        stop.Id, stop.Code, stop.Name, stop.PlatformCode, stop.Latitude, stop.Longitude);
}
