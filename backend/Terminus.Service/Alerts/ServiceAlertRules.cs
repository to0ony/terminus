using Terminus.Model.Common;
using Terminus.Model.Common.Enums;

namespace Terminus.Service.Alerts;

/// <summary>Stanje obavijesti i koja se obavijest odnosi na što (bez baze).</summary>
internal static class ServiceAlertRules
{
    /// <summary>Isto pravilo kao upit u ServiceAlertRepository.</summary>
    public static AlertState StateOf(IServiceAlertModel alert, DateTime now)
    {
        if (alert.Status == AlertStatus.Draft)
        {
            return AlertState.Draft;
        }

        if (alert.Periods.Any(p => Covers(p, now)))
        {
            return AlertState.Active;
        }

        return alert.Periods.Any(p => p.Start > now) ? AlertState.Upcoming : AlertState.Ended;
    }

    /// <summary>Razdoblje vrijedi u trenutku <paramref name="now"/> (početak uključen, kraj ne).</summary>
    public static bool Covers(IServiceAlertPeriodModel period, DateTime now) =>
        period.Start <= now && (period.End is null || period.End > now);

    public static bool HasEnded(IServiceAlertPeriodModel period, DateTime now) =>
        period.End is { } end && end <= now;

    /// <summary>
    /// Selektor se odnosi na stanicu: zadana stanica mora biti ona (ili njezin
    /// peron), a zadana linija, vrsta prijevoza i prijevoznik moraju odgovarati
    /// nekoj liniji koja kroz nju prolazi. Smjer se ne provjerava.
    /// </summary>
    public static bool AppliesToStop(IServiceAlertEntityModel selector, StopAlertScope scope)
    {
        if (selector.StopId is Guid stopId && !scope.StopIds.Contains(stopId))
        {
            return false;
        }

        if (!HasRouteFields(selector))
        {
            return selector.StopId is not null;
        }

        return scope.Routes.Any(route => MatchesRoute(selector, route));
    }

    /// <summary>
    /// Selektor se odnosi na liniju ako navodi liniju, vrstu prijevoza ili
    /// prijevoznika koji joj odgovaraju (i ako uz to navodi stanicu ili smjer).
    /// Selektor samo za stanicu ne računa se.
    /// </summary>
    public static bool AppliesToRoute(IServiceAlertEntityModel selector, AlertRouteRef route) =>
        HasRouteFields(selector) && MatchesRoute(selector, route);

    private static bool HasRouteFields(IServiceAlertEntityModel selector) =>
        selector.RouteId is not null || selector.RouteType is not null || selector.AgencyId is not null;

    private static bool MatchesRoute(IServiceAlertEntityModel selector, AlertRouteRef route) =>
        (selector.RouteId is null || selector.RouteId == route.Id)
        && (selector.RouteType is null || selector.RouteType == route.RouteType)
        && (selector.AgencyId is null || selector.AgencyId == route.AgencyId);

    /// <summary>Tekst na traženom jeziku ("en-GB" prihvaća i "en"), inače glavni (prvi).</summary>
    public static IServiceAlertTextModel TextFor(IServiceAlertModel alert, string? language)
    {
        if (!string.IsNullOrWhiteSpace(language))
        {
            var wanted = language.Trim();
            var primary = wanted.Split('-')[0];
            var match = alert.Texts.FirstOrDefault(t => string.Equals(t.Language, wanted, StringComparison.OrdinalIgnoreCase))
                ?? alert.Texts.FirstOrDefault(t => string.Equals(t.Language.Split('-')[0], primary, StringComparison.OrdinalIgnoreCase));
            if (match is not null)
            {
                return match;
            }
        }

        return alert.Texts[0];
    }
}
