using Terminus.Common;
using Terminus.Model.Common;
using Terminus.Model.Common.Enums;
using Terminus.Model.Common.Filters;

namespace Terminus.Service.Common;

/// <summary>
/// Obavijesti za putnike (GTFS-RT Service Alerts): uređivanje u dashboardu,
/// javni GTFS-RT feed i obavijesti za javne stranice.
/// </summary>
public interface IServiceAlertService
{
    Task<ServiceAlertView> GetAsync(Guid id, CancellationToken cancellationToken = default);

    Task<PagedResult<ServiceAlertView>> FindAsync(ServiceAlertFilter filter, CancellationToken cancellationToken = default);

    Task<ServiceAlertCounts> CountAsync(CancellationToken cancellationToken = default);

    /// <summary>Sprema novu obavijest kao skicu.</summary>
    Task<ServiceAlertView> CreateAsync(IServiceAlertModel alert, CancellationToken cancellationToken = default);

    /// <summary>
    /// Mijenja sadržaj obavijesti (tekstove, razdoblja, selektore); status ostaje.
    /// Objavljena obavijest mora ostati potpuna.
    /// </summary>
    Task<ServiceAlertView> UpdateAsync(Guid id, IServiceAlertModel alert, CancellationToken cancellationToken = default);

    /// <summary>Objavljuje obavijest; mora imati selektor i razdoblje koje nije završilo.</summary>
    /// <param name="user">Tko objavljuje (korisničko ime).</param>
    Task<ServiceAlertView> PublishAsync(Guid id, string? user, CancellationToken cancellationToken = default);

    /// <summary>Vraća objavljenu obavijest u skicu (nestaje iz feeda).</summary>
    Task<ServiceAlertView> UnpublishAsync(Guid id, CancellationToken cancellationToken = default);

    /// <summary>
    /// Završava aktivnu obavijest odmah: razdoblja koja traju završavaju sada, a
    /// buduća se brišu.
    /// </summary>
    Task<ServiceAlertView> EndAsync(Guid id, CancellationToken cancellationToken = default);

    /// <summary>Kopija kao nova skica, bez razdoblja koja su završila.</summary>
    Task<ServiceAlertView> DuplicateAsync(Guid id, CancellationToken cancellationToken = default);

    Task DeleteAsync(Guid id, CancellationToken cancellationToken = default);

    /// <summary>
    /// GTFS-RT feed objavljenih obavijesti koje nisu završile (aktivne i zakazane),
    /// kao protobuf ili, za provjeru, JSON.
    /// </summary>
    Task<AlertFeedFile> GetFeedAsync(bool json, CancellationToken cancellationToken = default);

    /// <summary>
    /// Objavljene obavijesti koje vrijede sada, za javne stranice. Uz kod stanice
    /// samo one za tu stanicu (s peronima) i linije kroz nju; uz kod linije samo
    /// one za tu liniju; bez oba sve.
    /// </summary>
    /// <param name="language">Željeni jezik teksta; bez njega (ili ako ga nema) glavni.</param>
    Task<IReadOnlyList<PublicAlert>> GetCurrentAsync(
        string? stopCode,
        string? routeCode,
        string? language,
        CancellationToken cancellationToken = default);
}

/// <summary>Obavijest sa stanjem u trenutku upita i onim na što selektori pokazuju.</summary>
public sealed record ServiceAlertView(IServiceAlertModel Alert, AlertState State, AlertReferences References);

/// <param name="ContentType">"application/x-protobuf" ili "application/json".</param>
public sealed record AlertFeedFile(byte[] Content, string ContentType);

/// <summary>Obavijest kako je vidi putnik: tekst na jednom jeziku i trenutno razdoblje.</summary>
/// <param name="Routes">Linije koje selektori izričito navode.</param>
/// <param name="Targets">Selektori (na što se odnosi), npr. za oznake na karti i uz polaske.</param>
/// <param name="Stops">Stanice koje selektori navode, s položajem za kartu.</param>
public sealed record PublicAlert(
    Guid Id,
    AlertCause Cause,
    AlertEffect Effect,
    AlertSeverity Severity,
    string Language,
    string Header,
    string? Description,
    string? Url,
    DateTime Start,
    DateTime? End,
    IReadOnlyList<AlertRouteRef> Routes,
    IReadOnlyList<IServiceAlertEntityModel> Targets,
    IReadOnlyList<AlertStopRef> Stops);
