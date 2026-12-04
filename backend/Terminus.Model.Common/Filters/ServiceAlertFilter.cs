using Terminus.Model.Common.Enums;

namespace Terminus.Model.Common.Filters;

public class ServiceAlertFilter
{
    /// <summary>Traži po naslovu (bez obzira na velika/mala slova).</summary>
    public string? Search { get; set; }

    public AlertState? State { get; set; }

    /// <summary>Obavijesti s barem jednim selektorom te linije.</summary>
    public Guid? RouteId { get; set; }

    /// <summary>Obavijesti s barem jednim selektorom te stanice.</summary>
    public Guid? StopId { get; set; }

    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
}
