using System.Globalization;
using System.Text.RegularExpressions;
using QuestPDF.Fluent;
using QuestPDF.Infrastructure;
using Terminus.Common.Exceptions;
using Terminus.Repository.Common;
using Terminus.Service.Common;

namespace Terminus.Service;

public class RoutePrintService(
    IRouteRepository routeRepository,
    RouteTimetablePdfService timetableService,
    RouteDiagramService diagramService) : IRoutePrintService
{
    /// <summary>Najviše linija u jednom PDF-u.</summary>
    public const int MaxRoutes = 100;

    public async Task<RoutePrintPdf> GetPdfAsync(
        IReadOnlyCollection<Guid> routeIds,
        RoutePrintOptions options,
        DateTimeOffset now,
        CancellationToken cancellationToken = default)
    {
        var ids = routeIds.Distinct().ToList();
        var errors = new ValidationErrors();
        if (ids.Count == 0)
        {
            errors.Add("Ids", "Odaberi barem jednu liniju.");
        }
        else if (ids.Count > MaxRoutes)
        {
            errors.Add("Ids", $"U jedan PDF stane najviše {MaxRoutes} linija.");
        }
        if (!options.Timetable && !options.Diagram)
        {
            errors.Add("Timetable", "Odaberi vozni red, shemu linije ili oboje.");
        }
        errors.ThrowIfAny();

        var documents = new List<IDocument>();
        var skipped = new List<string>();
        string? code = null;
        foreach (var id in ids)
        {
            var route = await routeRepository.GetAsync(id, cancellationToken)
                ?? throw new NotFoundException($"Linija {id} ne postoji.");

            var timetable = options.Timetable
                ? await timetableService.ComposeAsync(route.Id, now, cancellationToken)
                : null;
            var diagram = options.Diagram
                ? await diagramService.ComposeRouteAsync(route, options.DiagramOptions, cancellationToken)
                : null;

            if (timetable is null && diagram is null)
            {
                skipped.Add(route.ShortName ?? route.LongName ?? route.Code);
                continue;
            }
            code ??= route.ShortName ?? route.Code;
            documents.AddRange(new[] { timetable, diagram }.OfType<IDocument>());
        }

        if (documents.Count == 0)
        {
            throw new UnprocessableException(
                "PDF se ne može izraditi.",
                [ids.Count == 1
                    ? "Linija nema vožnji ni varijante sa stanicama za ispis."
                    : "Nijedna odabrana linija nema vožnji ni varijante sa stanicama za ispis."]);
        }

        var content = Document.Merge(documents).UseOriginalPageNumbers().GeneratePdf();
        var printed = ids.Count - skipped.Count;
        var name = printed == 1 ? Regex.Replace(code!, "[^A-Za-z0-9_-]", "_") : printed.ToString(CultureInfo.InvariantCulture);
        var prefix = (options.Timetable, options.Diagram) switch
        {
            (true, false) => "vozni-red-linija",
            (false, true) => "shema-linija",
            _ => "linije"
        };
        return new RoutePrintPdf(content, $"{prefix}-{name}.pdf", skipped);
    }
}
