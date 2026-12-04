using Terminus.Common;
using Terminus.Model.Common;
using Terminus.Model.Common.Enums;
using Terminus.Model.Common.Filters;
using Terminus.Repository.Common;
using Terminus.Service.Alerts;

namespace Terminus.Tests.Fakes;

/// <summary>Obavijesti, linije, stanice i prijevoznici u memoriji.</summary>
internal sealed class FakeServiceAlertRepository : IServiceAlertRepository
{
    public List<IServiceAlertModel> Alerts { get; } = [];
    public Dictionary<Guid, AlertAgencyRef> Agencies { get; } = [];
    public Dictionary<Guid, AlertRouteRef> Routes { get; } = [];
    public Dictionary<Guid, AlertStopRef> Stops { get; } = [];

    /// <summary>Linije koje prolaze stanicom (po Id-u stanice).</summary>
    public Dictionary<Guid, List<Guid>> RoutesAtStop { get; } = [];

    public Task<IServiceAlertModel?> GetAsync(Guid id, CancellationToken cancellationToken = default) =>
        Task.FromResult(Alerts.FirstOrDefault(a => a.Id == id));

    public Task<PagedResult<IServiceAlertModel>> FindAsync(ServiceAlertFilter filter, DateTime now, CancellationToken cancellationToken = default)
    {
        var items = Alerts
            .Where(a => filter.State is null || ServiceAlertRules.StateOf(a, now) == filter.State)
            .ToList();
        return Task.FromResult(new PagedResult<IServiceAlertModel>(items, filter.Page, filter.PageSize, items.Count));
    }

    public Task<ServiceAlertCounts> CountAsync(DateTime now, CancellationToken cancellationToken = default)
    {
        int Count(AlertState state) => Alerts.Count(a => ServiceAlertRules.StateOf(a, now) == state);
        return Task.FromResult(new ServiceAlertCounts(
            Count(AlertState.Draft), Count(AlertState.Active), Count(AlertState.Upcoming), Count(AlertState.Ended)));
    }

    public Task<IReadOnlyList<IServiceAlertModel>> GetPublishedAsync(DateTime now, CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<IServiceAlertModel>>(Alerts
            .Where(a => a.Status == AlertStatus.Published && a.Periods.Any(p => !ServiceAlertRules.HasEnded(p, now)))
            .ToList());

    public Task<IServiceAlertModel> InsertAsync(IServiceAlertModel alert, CancellationToken cancellationToken = default)
    {
        alert.Id = Guid.NewGuid();
        Alerts.Add(alert);
        return Task.FromResult(alert);
    }

    public Task<IServiceAlertModel?> UpdateAsync(IServiceAlertModel alert, CancellationToken cancellationToken = default)
    {
        var index = Alerts.FindIndex(a => a.Id == alert.Id);
        if (index < 0)
        {
            return Task.FromResult<IServiceAlertModel?>(null);
        }

        Alerts[index] = alert;
        return Task.FromResult<IServiceAlertModel?>(alert);
    }

    public Task<bool> DeleteAsync(Guid id, CancellationToken cancellationToken = default) =>
        Task.FromResult(Alerts.RemoveAll(a => a.Id == id) > 0);

    public Task<AlertReferences> GetReferencesAsync(
        IReadOnlyCollection<Guid> agencyIds,
        IReadOnlyCollection<Guid> routeIds,
        IReadOnlyCollection<Guid> stopIds,
        CancellationToken cancellationToken = default) =>
        Task.FromResult(new AlertReferences(
            Agencies.Where(kv => agencyIds.Contains(kv.Key)).ToDictionary(),
            Routes.Where(kv => routeIds.Contains(kv.Key)).ToDictionary(),
            Stops.Where(kv => stopIds.Contains(kv.Key)).ToDictionary()));

    public Task<StopAlertScope?> GetStopScopeAsync(string stopCode, CancellationToken cancellationToken = default)
    {
        var stop = Stops.Values.FirstOrDefault(s => s.Code == stopCode);
        if (stop is null)
        {
            return Task.FromResult<StopAlertScope?>(null);
        }

        var routes = RoutesAtStop.GetValueOrDefault(stop.Id, []).Select(id => Routes[id]).ToList();
        return Task.FromResult<StopAlertScope?>(new StopAlertScope(new HashSet<Guid> { stop.Id }, routes));
    }

    public Task<AlertRouteRef?> GetRouteByCodeAsync(string routeCode, CancellationToken cancellationToken = default) =>
        Task.FromResult(Routes.Values.FirstOrDefault(r => r.Code == routeCode));
}
