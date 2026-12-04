using System.Text.RegularExpressions;
using QuestPDF.Infrastructure;
using Terminus.Common.Exceptions;
using Terminus.Model.Common;
using Terminus.Model.Common.Enums;
using Terminus.Repository.Common;
using Terminus.Service.Common;
using Terminus.Service.Pdf;

namespace Terminus.Service;

public class RouteTimetablePdfService(
    IRouteRepository routeRepository,
    IDepartureRepository departureRepository,
    ITimetableService timetableService,
    ISettingsService settingsService) : IRouteTimetablePdfService
{
    private const string CannotCreate = "Vozni red se ne može izraditi.";

    public async Task<TimetablePdf> GetPdfAsync(Guid routeId, DateTimeOffset now, CancellationToken cancellationToken = default)
    {
        var sheet = await GetSheetAsync(routeId, now, cancellationToken);
        var content = RouteTimetableDocument.Generate(sheet, await OperatorNameAsync(cancellationToken));
        var code = Regex.Replace(sheet.Route.ShortName ?? sheet.Route.Code, "[^A-Za-z0-9_-]", "_");
        return new TimetablePdf(content, $"vozni-red-linija-{code}.pdf");
    }

    /// <summary>
    /// Vozni red linije kao dokument za spajanje s drugima; null ako linija ne
    /// vozi ni u jednom tipu dana.
    /// </summary>
    internal async Task<IDocument?> ComposeAsync(Guid routeId, DateTimeOffset now, CancellationToken cancellationToken)
    {
        RouteTimetableSheet sheet;
        try
        {
            sheet = await GetSheetAsync(routeId, now, cancellationToken);
        }
        catch (UnprocessableException)
        {
            return null;
        }
        return RouteTimetableDocument.Compose(sheet, await OperatorNameAsync(cancellationToken));
    }

    /// <summary>Naziv iz postavki, a bez njega prvi uneseni prijevoznik.</summary>
    private async Task<string?> OperatorNameAsync(CancellationToken cancellationToken)
    {
        var settings = await settingsService.GetAsync(cancellationToken);
        return settings.DisplayName ?? (await departureRepository.GetPrimaryAgencyAsync(cancellationToken))?.Name;
    }

    /// <summary>
    /// Tipovi dana koji vrijede danas ili kasnije, od radnog dana prema nedjelji,
    /// pa posebni (bez dana u tjednu); svaki s tablicom po smjeru.
    /// </summary>
    internal async Task<RouteTimetableSheet> GetSheetAsync(Guid routeId, DateTimeOffset now, CancellationToken cancellationToken)
    {
        var route = await routeRepository.GetAsync(routeId, cancellationToken)
            ?? throw new NotFoundException($"Linija {routeId} ne postoji.");

        var today = (await timetableService.GetServiceOverviewAsync(null, now, cancellationToken)).Date;
        var calendars = (await departureRepository.GetCalendarsAsync(cancellationToken))
            .Where(c => c.EndDate >= today)
            .OrderBy(FirstWeekday)
            .ThenBy(c => c.StartDate)
            .ThenBy(c => c.Name, StringComparer.CurrentCulture)
            .ToList();

        var days = new List<(IServiceCalendarModel, IReadOnlyList<RouteTimetable>)>();
        foreach (var calendar in calendars)
        {
            var all = await timetableService.GetRouteTimetableAsync(
                routeId, new RouteTimetableQuery(null, calendar.Id, null), now, cancellationToken);

            // Linija bez smjerova u GTFS-u ima jednu tablicu, inače svaki smjer svoju.
            var directions = all.Trips
                .Select(t => t.Trip.DirectionId)
                .OfType<TripDirection>()
                .Distinct()
                .Order()
                .ToList();
            var tables = new List<RouteTimetable>();
            if (directions.Count == 0)
            {
                tables.Add(all);
            }
            foreach (var direction in directions)
            {
                tables.Add(await timetableService.GetRouteTimetableAsync(
                    routeId, new RouteTimetableQuery(null, calendar.Id, direction), now, cancellationToken));
            }
            days.Add((calendar, tables));
        }

        var sheet = RouteTimetableSheetBuilder.Build(route, days);
        if (sheet.Days.Count == 0)
        {
            throw new UnprocessableException(CannotCreate, ["Linija nema vožnji ni u jednom tipu dana koji vrijedi od danas."]);
        }
        return sheet;
    }

    /// <summary>Prvi dan u tjednu kalendara (ponedjeljak 0); 7 za kalendar bez dana u tjednu.</summary>
    private static int FirstWeekday(IServiceCalendarModel calendar)
    {
        bool[] days = [calendar.Monday, calendar.Tuesday, calendar.Wednesday, calendar.Thursday, calendar.Friday, calendar.Saturday, calendar.Sunday];
        var first = Array.IndexOf(days, true);
        return first < 0 ? 7 : first;
    }
}
