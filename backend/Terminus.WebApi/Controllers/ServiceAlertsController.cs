using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.OutputCaching;
using Terminus.Common;
using Terminus.Service.Common;
using Terminus.WebApi.Contracts.Alerts;
using Terminus.WebApi.Infrastructure;

namespace Terminus.WebApi.Controllers;

/// <summary>
/// Obavijesti za putnike (GTFS-RT Service Alerts). Nova obavijest je skica;
/// u javnom feedu i na javnim stranicama je tek nakon objave.
/// </summary>
[ApiController]
[Route("api/alerts")]
[Produces("application/json")]
public class ServiceAlertsController(IServiceAlertService alertService, IOutputCacheStore outputCache) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<PagedResult<ServiceAlertResponse>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<PagedResult<ServiceAlertResponse>>> Find(
        [FromQuery] ServiceAlertListQuery query,
        CancellationToken cancellationToken)
    {
        var result = await alertService.FindAsync(query.ToFilter(), cancellationToken);
        return Ok(result.Map(a => a.ToResponse()));
    }

    /// <summary>Broj obavijesti po stanju (za kartice i pregled).</summary>
    [HttpGet("counts")]
    [ProducesResponseType<ServiceAlertCountsResponse>(StatusCodes.Status200OK)]
    public async Task<ActionResult<ServiceAlertCountsResponse>> Counts(CancellationToken cancellationToken)
    {
        var counts = await alertService.CountAsync(cancellationToken);
        return Ok(counts.ToResponse());
    }

    [HttpGet("{id:guid}")]
    [ProducesResponseType<ServiceAlertResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ServiceAlertResponse>> Get(Guid id, CancellationToken cancellationToken)
    {
        var alert = await alertService.GetAsync(id, cancellationToken);
        return Ok(alert.ToResponse());
    }

    /// <summary>Sprema novu obavijest kao skicu.</summary>
    [HttpPost]
    [ProducesResponseType<ServiceAlertResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<ServiceAlertResponse>> Create(ServiceAlertRequest request, CancellationToken cancellationToken)
    {
        var created = await alertService.CreateAsync(request.ToModel(), cancellationToken);
        return CreatedAtAction(nameof(Get), new { id = created.Alert.Id }, created.ToResponse());
    }

    /// <summary>Mijenja sadržaj obavijesti; objavljena ostaje objavljena.</summary>
    [HttpPut("{id:guid}")]
    [ProducesResponseType<ServiceAlertResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ServiceAlertResponse>> Update(Guid id, ServiceAlertRequest request, CancellationToken cancellationToken)
    {
        var updated = await alertService.UpdateAsync(id, request.ToModel(), cancellationToken);
        await EvictAsync(cancellationToken);
        return Ok(updated.ToResponse());
    }

    [HttpPost("{id:guid}/publish")]
    [ProducesResponseType<ServiceAlertResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ServiceAlertResponse>> Publish(Guid id, CancellationToken cancellationToken)
    {
        var published = await alertService.PublishAsync(id, User.Identity?.Name, cancellationToken);
        await EvictAsync(cancellationToken);
        return Ok(published.ToResponse());
    }

    /// <summary>Vraća obavijest u skicu; nestaje iz feeda i s javnih stranica.</summary>
    [HttpPost("{id:guid}/unpublish")]
    [ProducesResponseType<ServiceAlertResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ServiceAlertResponse>> Unpublish(Guid id, CancellationToken cancellationToken)
    {
        var draft = await alertService.UnpublishAsync(id, cancellationToken);
        await EvictAsync(cancellationToken);
        return Ok(draft.ToResponse());
    }

    /// <summary>Završava aktivnu obavijest odmah (razdoblja koja traju završavaju sada, buduća se brišu).</summary>
    [HttpPost("{id:guid}/end")]
    [ProducesResponseType<ServiceAlertResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<ServiceAlertResponse>> End(Guid id, CancellationToken cancellationToken)
    {
        var ended = await alertService.EndAsync(id, cancellationToken);
        await EvictAsync(cancellationToken);
        return Ok(ended.ToResponse());
    }

    /// <summary>Kopira obavijest kao novu skicu, bez razdoblja koja su završila.</summary>
    [HttpPost("{id:guid}/duplicate")]
    [ProducesResponseType<ServiceAlertResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ServiceAlertResponse>> Duplicate(Guid id, CancellationToken cancellationToken)
    {
        var copy = await alertService.DuplicateAsync(id, cancellationToken);
        return CreatedAtAction(nameof(Get), new { id = copy.Alert.Id }, copy.ToResponse());
    }

    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await alertService.DeleteAsync(id, cancellationToken);
        await EvictAsync(cancellationToken);
        return NoContent();
    }

    /// <summary>Javni feed i obavijesti na javnim stranicama odmah vide promjenu.</summary>
    private Task EvictAsync(CancellationToken cancellationToken) =>
        outputCache.EvictByTagAsync(PublicApi.AlertsTag, cancellationToken).AsTask();
}
