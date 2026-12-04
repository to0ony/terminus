using Terminus.Model.Common;
using Terminus.Model.Common.Enums;

namespace Terminus.Model;

public class ServiceAlertModel : IServiceAlertModel
{
    public Guid Id { get; set; }
    public AlertStatus Status { get; set; }
    public AlertCause Cause { get; set; } = AlertCause.UnknownCause;
    public AlertEffect Effect { get; set; } = AlertEffect.UnknownEffect;
    public AlertSeverity Severity { get; set; } = AlertSeverity.UnknownSeverity;
    public IReadOnlyList<IServiceAlertTextModel> Texts { get; set; } = [];
    public IReadOnlyList<IServiceAlertPeriodModel> Periods { get; set; } = [];
    public IReadOnlyList<IServiceAlertEntityModel> Entities { get; set; } = [];
    public DateTime? PublishedAt { get; set; }
    public string? PublishedBy { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class ServiceAlertTextModel : IServiceAlertTextModel
{
    public string Language { get; set; } = string.Empty;
    public string Header { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Url { get; set; }
}

public class ServiceAlertPeriodModel : IServiceAlertPeriodModel
{
    public DateTime Start { get; set; }
    public DateTime? End { get; set; }
}

public class ServiceAlertEntityModel : IServiceAlertEntityModel
{
    public Guid? AgencyId { get; set; }
    public Guid? RouteId { get; set; }
    public RouteType? RouteType { get; set; }
    public TripDirection? DirectionId { get; set; }
    public Guid? StopId { get; set; }
}
