using Terminus.Common;
using Terminus.Model.Common;
using Terminus.Model.Common.Filters;

namespace Terminus.Repository.Common;

public interface IServiceAlertRepository
{
    /// <returns>Obavijest s tekstovima, razdobljima i selektorima ili null.</returns>
    Task<IServiceAlertModel?> GetAsync(Guid id, CancellationToken cancellationToken = default);

    /// <param name="now">Trenutak prema kojem se računa stanje (aktivna, zakazana, završena).</param>
    /// <returns>Obavijesti, zadnje izmijenjene prve.</returns>
    Task<PagedResult<IServiceAlertModel>> FindAsync(ServiceAlertFilter filter, DateTime now, CancellationToken cancellationToken = default);

    /// <returns>Broj obavijesti po stanju u trenutku <paramref name="now"/>.</returns>
    Task<ServiceAlertCounts> CountAsync(DateTime now, CancellationToken cancellationToken = default);

    /// <summary>Objavljene obavijesti kojima neko razdoblje nije završilo (aktivne i zakazane).</summary>
    Task<IReadOnlyList<IServiceAlertModel>> GetPublishedAsync(DateTime now, CancellationToken cancellationToken = default);

    Task<IServiceAlertModel> InsertAsync(IServiceAlertModel alert, CancellationToken cancellationToken = default);

    /// <summary>Mijenja obavijest i zamjenjuje tekstove, razdoblja i selektore u jednoj transakciji.</summary>
    /// <returns>Ažurirana obavijest ili null ako ne postoji.</returns>
    Task<IServiceAlertModel?> UpdateAsync(IServiceAlertModel alert, CancellationToken cancellationToken = default);

    /// <returns>false ako obavijest ne postoji.</returns>
    Task<bool> DeleteAsync(Guid id, CancellationToken cancellationToken = default);

    /// <summary>Šifre i nazivi prijevoznika, linija i stanica na koje selektori pokazuju.</summary>
    Task<AlertReferences> GetReferencesAsync(
        IReadOnlyCollection<Guid> agencyIds,
        IReadOnlyCollection<Guid> routeIds,
        IReadOnlyCollection<Guid> stopIds,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Stanica po kodu s podređenim stanicama (peroni) i linijama koje kroz njih
    /// prolaze (prema varijantama); null ako stanica ne postoji.
    /// </summary>
    Task<StopAlertScope?> GetStopScopeAsync(string stopCode, CancellationToken cancellationToken = default);

    /// <summary>Linija po kodu; null ako ne postoji.</summary>
    Task<AlertRouteRef?> GetRouteByCodeAsync(string routeCode, CancellationToken cancellationToken = default);
}
