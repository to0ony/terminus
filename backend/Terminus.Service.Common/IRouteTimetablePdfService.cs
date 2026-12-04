namespace Terminus.Service.Common;

/// <summary>Vozni red cijele linije za ispis (PDF).</summary>
public interface IRouteTimetablePdfService
{
    /// <summary>
    /// Svaki tip dana (kalendar koji vrijedi danas ili kasnije) na svojoj stranici,
    /// u njemu smjerovi: stanice su redci, vožnje stupci. Tipovi dana u kojima
    /// linija ne vozi navedeni su na kraju. 422 ako linija ne vozi ni u jednom.
    /// </summary>
    Task<TimetablePdf> GetPdfAsync(Guid routeId, DateTimeOffset now, CancellationToken cancellationToken = default);
}
