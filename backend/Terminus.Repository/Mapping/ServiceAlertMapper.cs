using Terminus.DAL.Entities;
using Terminus.Model;
using Terminus.Model.Common;
using Terminus.Model.Common.Enums;

namespace Terminus.Repository.Mapping;

internal static class ServiceAlertMapper
{
    public static IServiceAlertModel ToModel(ServiceAlert entity) => new ServiceAlertModel
    {
        Id = entity.Id,
        Status = (AlertStatus)entity.Status,
        Cause = (AlertCause)entity.Cause,
        Effect = (AlertEffect)entity.Effect,
        Severity = (AlertSeverity)entity.Severity,
        Texts = entity.Texts
            .OrderBy(t => t.Sequence)
            .Select(t => (IServiceAlertTextModel)new ServiceAlertTextModel
            {
                Language = t.Language,
                Header = t.Header,
                Description = t.Description,
                Url = t.Url
            })
            .ToList(),
        Periods = entity.Periods
            .OrderBy(p => p.StartsAt)
            .Select(p => (IServiceAlertPeriodModel)new ServiceAlertPeriodModel
            {
                Start = DateTime.SpecifyKind(p.StartsAt, DateTimeKind.Utc),
                End = p.EndsAt is { } end ? DateTime.SpecifyKind(end, DateTimeKind.Utc) : null
            })
            .ToList(),
        Entities = entity.Entities
            .OrderBy(e => e.Sequence)
            .Select(e => (IServiceAlertEntityModel)new ServiceAlertEntityModel
            {
                AgencyId = e.AgencyId,
                RouteId = e.RouteId,
                RouteType = (RouteType?)e.RouteType,
                DirectionId = (TripDirection?)e.DirectionId,
                StopId = e.StopId
            })
            .ToList(),
        PublishedAt = entity.PublishedAt,
        PublishedBy = entity.PublishedBy,
        CreatedAt = entity.CreatedAt,
        UpdatedAt = entity.UpdatedAt
    };

    /// <summary>Prepisuje polja obavijesti (bez Id-a, djece i vremenskih oznaka).</summary>
    public static void Apply(IServiceAlertModel model, ServiceAlert entity)
    {
        entity.Status = (short)model.Status;
        entity.Cause = (short)model.Cause;
        entity.Effect = (short)model.Effect;
        entity.Severity = (short)model.Severity;
        entity.PublishedAt = model.PublishedAt;
        entity.PublishedBy = model.PublishedBy;
    }

    public static IEnumerable<ServiceAlertText> Texts(Guid alertId, IServiceAlertModel model) =>
        model.Texts.Select((t, i) => new ServiceAlertText
        {
            AlertId = alertId,
            Sequence = i + 1,
            Language = t.Language,
            Header = t.Header,
            Description = t.Description,
            Url = t.Url
        });

    public static IEnumerable<ServiceAlertPeriod> Periods(Guid alertId, IServiceAlertModel model) =>
        model.Periods.Select(p => new ServiceAlertPeriod
        {
            AlertId = alertId,
            StartsAt = p.Start,
            EndsAt = p.End
        });

    public static IEnumerable<ServiceAlertEntity> Entities(Guid alertId, IServiceAlertModel model) =>
        model.Entities.Select((e, i) => new ServiceAlertEntity
        {
            AlertId = alertId,
            Sequence = i + 1,
            AgencyId = e.AgencyId,
            RouteId = e.RouteId,
            RouteType = (short?)e.RouteType,
            DirectionId = (short?)e.DirectionId,
            StopId = e.StopId
        });
}
