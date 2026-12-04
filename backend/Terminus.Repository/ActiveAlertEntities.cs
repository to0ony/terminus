using Terminus.DAL;
using Terminus.DAL.Entities;
using Terminus.Model.Common.Enums;

namespace Terminus.Repository;

/// <summary>
/// Selektori objavljenih obavijesti koje sada traju, za filtre linija i stanica
/// („s aktivnom obavijesti”). Isto pravilo kao stanje Active u ServiceAlertRepository.
/// </summary>
internal static class ActiveAlertEntities
{
    private const short Published = (short)AlertStatus.Published;

    public static IQueryable<ServiceAlertEntity> Query(TerminusDbContext context, DateTime now) =>
        context.ServiceAlertEntities.Where(e =>
            e.Alert.Status == Published &&
            e.Alert.Periods.Any(p => p.StartsAt <= now && (p.EndsAt == null || p.EndsAt > now)));
}
