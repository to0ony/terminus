using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Terminus.Common;
using Terminus.Common.Exceptions;
using Terminus.DAL;
using Terminus.DAL.Entities;
using Terminus.Model.Common;
using Terminus.Model.Common.Enums;
using Terminus.Model.Common.Filters;
using Terminus.Repository.Common;
using Terminus.Repository.Mapping;

namespace Terminus.Repository;

public class ServiceAlertRepository(TerminusDbContext context) : IServiceAlertRepository
{
    private const short Draft = (short)AlertStatus.Draft;
    private const short Published = (short)AlertStatus.Published;

    public async Task<IServiceAlertModel?> GetAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var entity = await WithChildren(context.ServiceAlerts.AsNoTracking())
            .FirstOrDefaultAsync(a => a.Id == id, cancellationToken);

        return entity is null ? null : ServiceAlertMapper.ToModel(entity);
    }

    public async Task<PagedResult<IServiceAlertModel>> FindAsync(
        ServiceAlertFilter filter,
        DateTime now,
        CancellationToken cancellationToken = default)
    {
        var query = context.ServiceAlerts.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var pattern = LikePattern.Contains(filter.Search);
            query = query.Where(a => a.Texts.Any(t => EF.Functions.ILike(t.Header, pattern, LikePattern.EscapeCharacter)));
        }

        if (filter.State is AlertState state)
        {
            query = query.Where(InState(state, now));
        }

        if (filter.RouteId is Guid routeId)
        {
            query = query.Where(a => a.Entities.Any(e => e.RouteId == routeId));
        }

        if (filter.StopId is Guid stopId)
        {
            query = query.Where(a => a.Entities.Any(e => e.StopId == stopId));
        }

        var totalCount = await query.CountAsync(cancellationToken);

        var entities = await WithChildren(query
                .OrderByDescending(a => a.UpdatedAt)
                .ThenBy(a => a.Id)
                .Skip((filter.Page - 1) * filter.PageSize)
                .Take(filter.PageSize))
            .AsSplitQuery()
            .ToListAsync(cancellationToken);

        return new PagedResult<IServiceAlertModel>(
            entities.Select(ServiceAlertMapper.ToModel).ToList(),
            filter.Page,
            filter.PageSize,
            totalCount);
    }

    public async Task<ServiceAlertCounts> CountAsync(DateTime now, CancellationToken cancellationToken = default)
    {
        var alerts = context.ServiceAlerts.AsNoTracking();
        return new ServiceAlertCounts(
            Draft: await alerts.CountAsync(InState(AlertState.Draft, now), cancellationToken),
            Active: await alerts.CountAsync(InState(AlertState.Active, now), cancellationToken),
            Upcoming: await alerts.CountAsync(InState(AlertState.Upcoming, now), cancellationToken),
            Ended: await alerts.CountAsync(InState(AlertState.Ended, now), cancellationToken));
    }

    public async Task<IReadOnlyList<IServiceAlertModel>> GetPublishedAsync(DateTime now, CancellationToken cancellationToken = default)
    {
        var entities = await WithChildren(context.ServiceAlerts.AsNoTracking()
                .Where(a => a.Status == Published && a.Periods.Any(p => p.EndsAt == null || p.EndsAt > now))
                .OrderBy(a => a.CreatedAt)
                .ThenBy(a => a.Id))
            .AsSplitQuery()
            .ToListAsync(cancellationToken);

        return entities.Select(ServiceAlertMapper.ToModel).ToList();
    }

    public async Task<IServiceAlertModel> InsertAsync(IServiceAlertModel alert, CancellationToken cancellationToken = default)
    {
        var entity = new ServiceAlert();
        ServiceAlertMapper.Apply(alert, entity);
        foreach (var text in ServiceAlertMapper.Texts(Guid.Empty, alert))
        {
            entity.Texts.Add(text);
        }

        foreach (var period in ServiceAlertMapper.Periods(Guid.Empty, alert))
        {
            entity.Periods.Add(period);
        }

        foreach (var selector in ServiceAlertMapper.Entities(Guid.Empty, alert))
        {
            entity.Entities.Add(selector);
        }

        context.ServiceAlerts.Add(entity);
        await SaveChangesAsync(cancellationToken);

        return ServiceAlertMapper.ToModel(entity);
    }

    public async Task<IServiceAlertModel?> UpdateAsync(IServiceAlertModel alert, CancellationToken cancellationToken = default)
    {
        var entity = await context.ServiceAlerts.FirstOrDefaultAsync(a => a.Id == alert.Id, cancellationToken);
        if (entity is null)
        {
            return null;
        }

        // ExecuteDelete se izvršava odmah, izvan SaveChanges, pa sve mora biti u istoj transakciji.
        await using var transaction = await context.Database.BeginTransactionAsync(cancellationToken);

        await context.ServiceAlertTexts.Where(t => t.AlertId == alert.Id).ExecuteDeleteAsync(cancellationToken);
        await context.ServiceAlertPeriods.Where(p => p.AlertId == alert.Id).ExecuteDeleteAsync(cancellationToken);
        await context.ServiceAlertEntities.Where(e => e.AlertId == alert.Id).ExecuteDeleteAsync(cancellationToken);

        ServiceAlertMapper.Apply(alert, entity);
        context.Entry(entity).Property(e => e.UpdatedAt).IsModified = true;

        context.ServiceAlertTexts.AddRange(ServiceAlertMapper.Texts(entity.Id, alert));
        context.ServiceAlertPeriods.AddRange(ServiceAlertMapper.Periods(entity.Id, alert));
        context.ServiceAlertEntities.AddRange(ServiceAlertMapper.Entities(entity.Id, alert));

        await SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return await GetAsync(entity.Id, cancellationToken);
    }

    public async Task<bool> DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        // Tekstovi, razdoblja i selektori se brišu kaskadno.
        var deleted = await context.ServiceAlerts
            .Where(a => a.Id == id)
            .ExecuteDeleteAsync(cancellationToken);

        return deleted > 0;
    }

    public async Task<AlertReferences> GetReferencesAsync(
        IReadOnlyCollection<Guid> agencyIds,
        IReadOnlyCollection<Guid> routeIds,
        IReadOnlyCollection<Guid> stopIds,
        CancellationToken cancellationToken = default)
    {
        var agencies = agencyIds.Count == 0
            ? []
            : await context.Agencies.AsNoTracking()
                .Where(a => agencyIds.Contains(a.Id))
                .Select(a => new AlertAgencyRef(a.Id, a.Code, a.Name))
                .ToListAsync(cancellationToken);

        var routes = routeIds.Count == 0
            ? []
            : await RouteRefs(context.Routes.AsNoTracking().Where(r => routeIds.Contains(r.Id)))
                .ToListAsync(cancellationToken);

        var stops = stopIds.Count == 0
            ? []
            : await context.Stops.AsNoTracking()
                .Where(s => stopIds.Contains(s.Id))
                .Select(s => new AlertStopRef(s.Id, s.Code, s.Name, s.PlatformCode, s.Latitude, s.Longitude))
                .ToListAsync(cancellationToken);

        return new AlertReferences(
            agencies.ToDictionary(a => a.Id),
            routes.ToDictionary(r => r.Id),
            stops.ToDictionary(s => s.Id));
    }

    public async Task<StopAlertScope?> GetStopScopeAsync(string stopCode, CancellationToken cancellationToken = default)
    {
        var stop = await context.Stops.AsNoTracking()
            .Where(s => s.Code == stopCode)
            .Select(s => new { s.Id })
            .FirstOrDefaultAsync(cancellationToken);
        if (stop is null)
        {
            return null;
        }

        var stopIds = await context.Stops.AsNoTracking()
            .Where(s => s.Id == stop.Id || s.ParentStationId == stop.Id)
            .Select(s => s.Id)
            .ToListAsync(cancellationToken);

        var routeIds = context.RouteVariantStops
            .Where(vs => stopIds.Contains(vs.StopId))
            .Select(vs => vs.Variant.RouteId);

        var routes = await RouteRefs(context.Routes.AsNoTracking().Where(r => routeIds.Contains(r.Id)))
            .ToListAsync(cancellationToken);

        return new StopAlertScope(stopIds.ToHashSet(), routes);
    }

    public Task<AlertRouteRef?> GetRouteByCodeAsync(string routeCode, CancellationToken cancellationToken = default) =>
        RouteRefs(context.Routes.AsNoTracking().Where(r => r.Code == routeCode))
            .Select(r => (AlertRouteRef?)r)
            .FirstOrDefaultAsync(cancellationToken);

    private static IQueryable<AlertRouteRef> RouteRefs(IQueryable<Route> routes) =>
        routes.Select(r => new AlertRouteRef(
            r.Id, r.Code, r.ShortName, r.LongName, r.Color, r.TextColor, (RouteType)r.RouteType, r.AgencyId));

    private static IQueryable<ServiceAlert> WithChildren(IQueryable<ServiceAlert> query) =>
        query
            .Include(a => a.Texts)
            .Include(a => a.Periods)
            .Include(a => a.Entities);

    /// <summary>Isto pravilo kao ServiceAlertStates u servisu, kao upit za bazu.</summary>
    private static Expression<Func<ServiceAlert, bool>> InState(AlertState state, DateTime now) => state switch
    {
        AlertState.Draft => a => a.Status == Draft,
        AlertState.Active => a => a.Status == Published
            && a.Periods.Any(p => p.StartsAt <= now && (p.EndsAt == null || p.EndsAt > now)),
        AlertState.Upcoming => a => a.Status == Published
            && !a.Periods.Any(p => p.StartsAt <= now && (p.EndsAt == null || p.EndsAt > now))
            && a.Periods.Any(p => p.StartsAt > now),
        AlertState.Ended => a => a.Status == Published
            && !a.Periods.Any(p => p.EndsAt == null || p.EndsAt > now),
        _ => throw new ArgumentOutOfRangeException(nameof(state), state, null)
    };

    private async Task SaveChangesAsync(CancellationToken cancellationToken)
    {
        try
        {
            await context.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex) when (ex.GetBaseException() is PostgresException { SqlState: PostgresErrorCodes.ForeignKeyViolation })
        {
            throw new NotFoundException("Linija, stanica ili prijevoznik iz obavijesti u međuvremenu je obrisan.", ex);
        }
    }
}
