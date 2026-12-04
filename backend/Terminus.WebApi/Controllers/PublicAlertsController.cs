using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Cors;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.OutputCaching;
using Microsoft.AspNetCore.RateLimiting;
using Terminus.Common.Exceptions;
using Terminus.Service.Common;
using Terminus.WebApi.Contracts.Alerts;
using Terminus.WebApi.Infrastructure;

namespace Terminus.WebApi.Controllers;

/// <summary>
/// Obavijesti za putnike bez prijave: GTFS-RT feed za aplikacije (Google Maps,
/// Transit…) i JSON za javne stranice. Dostupne s bilo koje domene (CORS).
/// </summary>
[ApiController]
[AllowAnonymous]
[EnableCors(PublicApi.CorsPolicy)]
[EnableRateLimiting(PublicApi.RateLimitPolicy)]
public class PublicAlertsController(IServiceAlertService alertService, ISettingsService settingsService) : ControllerBase
{
    /// <summary>
    /// GTFS-RT feed obavijesti (FULL_DATASET): objavljene obavijesti koje vrijede
    /// sada ili tek počinju. Objavljen je zajedno s javnim GTFS feedom (404 ako on
    /// nije uključen). Uz ?format=json isti sadržaj kao JSON, za provjeru.
    /// </summary>
    [HttpGet("api/public/gtfs-rt/alerts")]
    [OutputCache(PolicyName = PublicApi.AlertsCachePolicy)]
    [ProducesResponseType<FileContentResult>(StatusCodes.Status200OK, "application/x-protobuf", "application/json")]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> Feed([FromQuery] string? format, CancellationToken cancellationToken)
    {
        var settings = await settingsService.GetAsync(cancellationToken);
        if (!settings.PublicGtfsEnabled)
        {
            throw new NotFoundException("GTFS feed nije javno objavljen.");
        }

        var json = string.Equals(format, "json", StringComparison.OrdinalIgnoreCase);
        var feed = await alertService.GetFeedAsync(json, cancellationToken);
        return File(feed.Content, feed.ContentType);
    }

    /// <summary>
    /// Obavijesti koje vrijede sada, najozbiljnije prve. Uz stop (kod stanice) samo
    /// one za tu stanicu, njezine perone i linije kroz nju; uz route (kod linije)
    /// samo one za tu liniju.
    /// </summary>
    /// <param name="stop">GTFS stop_id stanice.</param>
    /// <param name="route">GTFS route_id linije.</param>
    /// <param name="lang">Željeni jezik teksta, npr. "en"; inače glavni.</param>
    [HttpGet("api/public/alerts")]
    [Produces("application/json")]
    [OutputCache(PolicyName = PublicApi.AlertsCachePolicy)]
    [ProducesResponseType<IReadOnlyList<PublicAlertResponse>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status429TooManyRequests)]
    public async Task<ActionResult<IReadOnlyList<PublicAlertResponse>>> Current(
        [FromQuery] string? stop,
        [FromQuery] string? route,
        [FromQuery] string? lang,
        CancellationToken cancellationToken)
    {
        var alerts = await alertService.GetCurrentAsync(stop, route, lang, cancellationToken);
        return Ok(alerts.Select(a => a.ToResponse()).ToList());
    }
}
