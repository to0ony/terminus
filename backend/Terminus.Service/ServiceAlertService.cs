using Terminus.Common;
using Terminus.Common.Exceptions;
using Terminus.Model;
using Terminus.Model.Common;
using Terminus.Model.Common.Enums;
using Terminus.Model.Common.Filters;
using Terminus.Repository.Common;
using Terminus.Service.Alerts;
using Terminus.Service.Common;
using static Terminus.Service.Validators;

namespace Terminus.Service;

public class ServiceAlertService(IServiceAlertRepository repository, TimeProvider timeProvider) : IServiceAlertService
{
    /// <summary>Aplikacije prikazuju naslov u jednom retku ili dva.</summary>
    public const int MaxHeaderLength = 200;

    public const int MaxDescriptionLength = 4000;
    public const int MaxPeriods = 50;
    public const int MaxEntities = 200;

    public async Task<ServiceAlertView> GetAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var alert = await repository.GetAsync(id, cancellationToken) ?? throw AlertNotFound(id);
        return (await ViewsAsync([alert], cancellationToken))[0];
    }

    public async Task<PagedResult<ServiceAlertView>> FindAsync(ServiceAlertFilter filter, CancellationToken cancellationToken = default)
    {
        var errors = new ValidationErrors();
        errors.AddPagingErrors(filter.Page, filter.PageSize);
        if (filter.State is { } state && !Enum.IsDefined(state))
        {
            errors.Add(nameof(filter.State), "Nepoznato stanje obavijesti.");
        }

        errors.ThrowIfAny();

        var page = await repository.FindAsync(filter, Now(), cancellationToken);
        var views = await ViewsAsync(page.Items, cancellationToken);
        return new PagedResult<ServiceAlertView>(views, page.Page, page.PageSize, page.TotalCount);
    }

    public Task<ServiceAlertCounts> CountAsync(CancellationToken cancellationToken = default) =>
        repository.CountAsync(Now(), cancellationToken);

    public async Task<ServiceAlertView> CreateAsync(IServiceAlertModel alert, CancellationToken cancellationToken = default)
    {
        alert.Id = Guid.Empty;
        alert.Status = AlertStatus.Draft;
        alert.PublishedAt = null;
        alert.PublishedBy = null;
        Normalize(alert);
        await ValidateAsync(alert, publishing: false, cancellationToken);

        var created = await repository.InsertAsync(alert, cancellationToken);
        return (await ViewsAsync([created], cancellationToken))[0];
    }

    public async Task<ServiceAlertView> UpdateAsync(Guid id, IServiceAlertModel alert, CancellationToken cancellationToken = default)
    {
        var existing = await repository.GetAsync(id, cancellationToken) ?? throw AlertNotFound(id);

        alert.Id = id;
        alert.Status = existing.Status;
        alert.PublishedAt = existing.PublishedAt;
        alert.PublishedBy = existing.PublishedBy;
        Normalize(alert);
        await ValidateAsync(alert, publishing: false, cancellationToken);

        return await SaveAsync(alert, cancellationToken);
    }

    public async Task<ServiceAlertView> PublishAsync(Guid id, string? user, CancellationToken cancellationToken = default)
    {
        var alert = await repository.GetAsync(id, cancellationToken) ?? throw AlertNotFound(id);

        alert.Status = AlertStatus.Published;
        alert.PublishedAt = Now();
        alert.PublishedBy = NullIfBlank(user);
        await ValidateAsync(alert, publishing: true, cancellationToken);

        return await SaveAsync(alert, cancellationToken);
    }

    public async Task<ServiceAlertView> UnpublishAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var alert = await repository.GetAsync(id, cancellationToken) ?? throw AlertNotFound(id);

        alert.Status = AlertStatus.Draft;
        alert.PublishedAt = null;
        alert.PublishedBy = null;

        return await SaveAsync(alert, cancellationToken);
    }

    public async Task<ServiceAlertView> EndAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var alert = await repository.GetAsync(id, cancellationToken) ?? throw AlertNotFound(id);
        var now = Now();

        if (ServiceAlertRules.StateOf(alert, now) != AlertState.Active)
        {
            throw new UnprocessableException(
                "Završiti se može samo obavijest koja je objavljena i vrijedi sada.",
                ["Zakazanu obavijest vrati u skicu ili je obriši."]);
        }

        alert.Periods = alert.Periods
            .Where(p => p.Start < now)
            .Select(p => (IServiceAlertPeriodModel)new ServiceAlertPeriodModel
            {
                Start = p.Start,
                End = p.End is { } end && end <= now ? end : now
            })
            .ToList();

        return await SaveAsync(alert, cancellationToken);
    }

    public async Task<ServiceAlertView> DuplicateAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var alert = await repository.GetAsync(id, cancellationToken) ?? throw AlertNotFound(id);
        var now = Now();

        alert.Id = Guid.Empty;
        alert.Status = AlertStatus.Draft;
        alert.PublishedAt = null;
        alert.PublishedBy = null;
        alert.Periods = alert.Periods.Where(p => !ServiceAlertRules.HasEnded(p, now)).ToList();

        var created = await repository.InsertAsync(alert, cancellationToken);
        return (await ViewsAsync([created], cancellationToken))[0];
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        if (!await repository.DeleteAsync(id, cancellationToken))
        {
            throw AlertNotFound(id);
        }
    }

    public async Task<AlertFeedFile> GetFeedAsync(bool json, CancellationToken cancellationToken = default)
    {
        var now = Now();
        var alerts = await repository.GetPublishedAsync(now, cancellationToken);
        var references = await ReferencesAsync(alerts, cancellationToken);
        var feed = ServiceAlertFeedBuilder.Build(alerts, references, now);

        return json
            ? new AlertFeedFile(System.Text.Encoding.UTF8.GetBytes(ServiceAlertFeedBuilder.ToJson(feed)), "application/json")
            : new AlertFeedFile(ServiceAlertFeedBuilder.ToBytes(feed), "application/x-protobuf");
    }

    public async Task<IReadOnlyList<PublicAlert>> GetCurrentAsync(
        string? stopCode,
        string? routeCode,
        string? language,
        CancellationToken cancellationToken = default)
    {
        stopCode = NullIfBlank(stopCode);
        routeCode = NullIfBlank(routeCode);

        StopAlertScope? stopScope = null;
        if (stopCode is not null)
        {
            stopScope = await repository.GetStopScopeAsync(stopCode, cancellationToken)
                ?? throw new NotFoundException($"Stanica '{stopCode}' ne postoji.");
        }

        AlertRouteRef? route = null;
        if (routeCode is not null)
        {
            route = await repository.GetRouteByCodeAsync(routeCode, cancellationToken)
                ?? throw new NotFoundException($"Linija '{routeCode}' ne postoji.");
        }

        var now = Now();
        var alerts = (await repository.GetPublishedAsync(now, cancellationToken))
            .Where(a => a.Texts.Count > 0 && a.Entities.Count > 0 && a.Periods.Any(p => ServiceAlertRules.Covers(p, now)))
            .Where(a => stopScope is null || a.Entities.Any(e => ServiceAlertRules.AppliesToStop(e, stopScope)))
            .Where(a => route is null || a.Entities.Any(e => ServiceAlertRules.AppliesToRoute(e, route)))
            .ToList();

        var references = await ReferencesAsync(alerts, cancellationToken);

        return alerts
            .OrderByDescending(a => a.Severity)
            .ThenByDescending(a => a.PublishedAt)
            .Select(a =>
            {
                var text = ServiceAlertRules.TextFor(a, language);
                var period = a.Periods.First(p => ServiceAlertRules.Covers(p, now));
                var routes = a.Entities
                    .Where(e => e.RouteId is not null)
                    .Select(e => references.Routes.GetValueOrDefault(e.RouteId!.Value))
                    .OfType<AlertRouteRef>()
                    .DistinctBy(r => r.Id)
                    .ToList();
                var stops = a.Entities
                    .Where(e => e.StopId is not null)
                    .Select(e => references.Stops.GetValueOrDefault(e.StopId!.Value))
                    .OfType<AlertStopRef>()
                    .DistinctBy(s => s.Id)
                    .ToList();

                return new PublicAlert(
                    a.Id, a.Cause, a.Effect, a.Severity,
                    text.Language, text.Header, text.Description, text.Url,
                    period.Start, period.End, routes, a.Entities, stops);
            })
            .ToList();
    }

    private async Task<ServiceAlertView> SaveAsync(IServiceAlertModel alert, CancellationToken cancellationToken)
    {
        var saved = await repository.UpdateAsync(alert, cancellationToken) ?? throw AlertNotFound(alert.Id);
        return (await ViewsAsync([saved], cancellationToken))[0];
    }

    private async Task<IReadOnlyList<ServiceAlertView>> ViewsAsync(IReadOnlyList<IServiceAlertModel> alerts, CancellationToken cancellationToken)
    {
        var now = Now();
        var references = await ReferencesAsync(alerts, cancellationToken);
        return alerts.Select(a => new ServiceAlertView(a, ServiceAlertRules.StateOf(a, now), references)).ToList();
    }

    private Task<AlertReferences> ReferencesAsync(IReadOnlyList<IServiceAlertModel> alerts, CancellationToken cancellationToken)
    {
        var selectors = alerts.SelectMany(a => a.Entities).ToList();
        if (selectors.Count == 0)
        {
            return Task.FromResult(AlertReferences.Empty);
        }

        return repository.GetReferencesAsync(
            selectors.Select(e => e.AgencyId).OfType<Guid>().ToHashSet(),
            selectors.Select(e => e.RouteId).OfType<Guid>().ToHashSet(),
            selectors.Select(e => e.StopId).OfType<Guid>().ToHashSet(),
            cancellationToken);
    }

    private static void Normalize(IServiceAlertModel alert)
    {
        alert.Texts = alert.Texts
            .Select(t => (IServiceAlertTextModel)new ServiceAlertTextModel
            {
                Language = t.Language?.Trim().ToLowerInvariant() ?? string.Empty,
                Header = t.Header?.Trim() ?? string.Empty,
                Description = NullIfBlank(t.Description),
                Url = NullIfBlank(t.Url)
            })
            .ToList();

        alert.Periods = alert.Periods
            .Select(p => (IServiceAlertPeriodModel)new ServiceAlertPeriodModel
            {
                Start = ToUtc(p.Start),
                End = p.End is { } end ? ToUtc(end) : null
            })
            .OrderBy(p => p.Start)
            .ToList();

        // Isti selektor dvaput ne mijenja ništa.
        alert.Entities = alert.Entities
            .DistinctBy(e => (e.AgencyId, e.RouteId, e.RouteType, e.DirectionId, e.StopId))
            .ToList();
    }

    /// <param name="publishing">
    /// Provjere za objavu: selektor i razdoblje koje nije završilo. Objavljena
    /// obavijest uvijek mora imati selektor i razdoblje.
    /// </param>
    private async Task ValidateAsync(IServiceAlertModel alert, bool publishing, CancellationToken cancellationToken)
    {
        var errors = new ValidationErrors();

        if (!Enum.IsDefined(alert.Cause))
        {
            errors.Add(nameof(alert.Cause), "Nepoznat uzrok.");
        }

        if (!Enum.IsDefined(alert.Effect))
        {
            errors.Add(nameof(alert.Effect), "Nepoznata posljedica.");
        }

        if (!Enum.IsDefined(alert.Severity))
        {
            errors.Add(nameof(alert.Severity), "Nepoznata ozbiljnost.");
        }

        ValidateTexts(alert, errors);
        ValidatePeriods(alert, errors);
        await ValidateEntitiesAsync(alert, errors, cancellationToken);

        if (alert.Status == AlertStatus.Published)
        {
            if (alert.Entities.Count == 0)
            {
                errors.Add(nameof(alert.Entities), "Objavljena obavijest mora se odnositi na barem jednu liniju, stanicu ili prijevoznika.");
            }

            if (alert.Periods.Count == 0)
            {
                errors.Add(nameof(alert.Periods), "Objavljena obavijest mora imati barem jedno razdoblje.");
            }
            else if (publishing && alert.Periods.All(p => ServiceAlertRules.HasEnded(p, Now())))
            {
                errors.Add(nameof(alert.Periods), "Sva razdoblja su već završila; dodaj razdoblje koje traje ili tek počinje.");
            }
        }

        errors.ThrowIfAny();
    }

    private static void ValidateTexts(IServiceAlertModel alert, ValidationErrors errors)
    {
        if (alert.Texts.Count == 0)
        {
            errors.Add(nameof(alert.Texts), "Obavijest mora imati tekst na barem jednom jeziku.");
            return;
        }

        var languages = new HashSet<string>();
        for (var i = 0; i < alert.Texts.Count; i++)
        {
            var text = alert.Texts[i];
            var prefix = $"Texts[{i}]";

            if (!IsKnownLanguage(text.Language) || text.Language.Length == 0)
            {
                errors.Add($"{prefix}.Language", "Jezik mora biti oznaka poput \"hr\" ili \"en\".");
            }
            else if (!languages.Add(text.Language))
            {
                errors.Add($"{prefix}.Language", "Isti jezik je naveden dvaput.");
            }

            if (text.Header.Length == 0)
            {
                errors.Add($"{prefix}.Header", "Naslov je obavezan.");
            }
            else if (text.Header.Length > MaxHeaderLength)
            {
                errors.Add($"{prefix}.Header", $"Naslov može imati najviše {MaxHeaderLength} znakova.");
            }

            if (text.Description?.Length > MaxDescriptionLength)
            {
                errors.Add($"{prefix}.Description", $"Opis može imati najviše {MaxDescriptionLength} znakova.");
            }

            if (text.Url is not null && !IsHttpUrl(text.Url))
            {
                errors.Add($"{prefix}.Url", "Adresa mora biti potpuna http ili https adresa.");
            }
        }
    }

    private static void ValidatePeriods(IServiceAlertModel alert, ValidationErrors errors)
    {
        if (alert.Periods.Count > MaxPeriods)
        {
            errors.Add(nameof(alert.Periods), $"Obavijest može imati najviše {MaxPeriods} razdoblja.");
        }

        for (var i = 0; i < alert.Periods.Count; i++)
        {
            var period = alert.Periods[i];
            if (period.End is { } end && end <= period.Start)
            {
                errors.Add($"Periods[{i}].End", "Kraj mora biti nakon početka.");
            }
        }
    }

    private async Task ValidateEntitiesAsync(IServiceAlertModel alert, ValidationErrors errors, CancellationToken cancellationToken)
    {
        if (alert.Entities.Count > MaxEntities)
        {
            errors.Add(nameof(alert.Entities), $"Obavijest se može odnositi na najviše {MaxEntities} stavki.");
        }

        var references = await ReferencesAsync([alert], cancellationToken);

        for (var i = 0; i < alert.Entities.Count; i++)
        {
            var selector = alert.Entities[i];
            var prefix = $"Entities[{i}]";

            if (selector.AgencyId is null && selector.RouteId is null && selector.RouteType is null && selector.StopId is null)
            {
                errors.Add(prefix, "Navedi prijevoznika, liniju, vrstu prijevoza ili stanicu.");
            }

            if (selector.DirectionId is { } direction)
            {
                if (selector.RouteId is null)
                {
                    errors.Add($"{prefix}.DirectionId", "Smjer se može navesti samo uz liniju.");
                }
                else if (!Enum.IsDefined(direction))
                {
                    errors.Add($"{prefix}.DirectionId", "Smjer mora biti 0 ili 1.");
                }
            }

            if (selector.RouteType is { } routeType && !RouteTypes.IsValid(routeType))
            {
                errors.Add($"{prefix}.RouteType", "Nepoznata vrsta prijevoza.");
            }

            if (selector.AgencyId is Guid agencyId && !references.Agencies.ContainsKey(agencyId))
            {
                errors.Add($"{prefix}.AgencyId", "Prijevoznik ne postoji.");
            }

            if (selector.RouteId is Guid routeId && !references.Routes.ContainsKey(routeId))
            {
                errors.Add($"{prefix}.RouteId", "Linija ne postoji.");
            }

            if (selector.StopId is Guid stopId && !references.Stops.ContainsKey(stopId))
            {
                errors.Add($"{prefix}.StopId", "Stanica ne postoji.");
            }
        }
    }

    /// <summary>Vrijeme bez zone (npr. iz JSON-a bez "Z") smatra se UTC-om.</summary>
    private static DateTime ToUtc(DateTime value) => value.Kind switch
    {
        DateTimeKind.Utc => value,
        DateTimeKind.Local => value.ToUniversalTime(),
        _ => DateTime.SpecifyKind(value, DateTimeKind.Utc)
    };

    private DateTime Now() => timeProvider.GetUtcNow().UtcDateTime;

    private static NotFoundException AlertNotFound(Guid id) => new($"Obavijest {id} ne postoji.");
}
