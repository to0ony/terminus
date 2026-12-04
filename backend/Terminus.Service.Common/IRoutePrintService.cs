namespace Terminus.Service.Common;

/// <summary>PDF jedne ili više linija: vozni red, shema ili oboje.</summary>
public interface IRoutePrintService
{
    /// <summary>
    /// Za svaku liniju, redom kojim su zadane, vozni red i/ili shema, svaki od
    /// nove stranice. Linija bez ičega za ispis (bez vožnji ni varijante sa
    /// stanicama) se preskače; ako takve su sve, 422.
    /// </summary>
    Task<RoutePrintPdf> GetPdfAsync(
        IReadOnlyCollection<Guid> routeIds,
        RoutePrintOptions options,
        DateTimeOffset now,
        CancellationToken cancellationToken = default);
}

/// <param name="Timetable">Vozni red linije po tipovima dana.</param>
/// <param name="Diagram">Shema linije (format, jezik i minute iz <paramref name="DiagramOptions"/>).</param>
public sealed record RoutePrintOptions(bool Timetable, bool Diagram, RouteDiagramPdfOptions DiagramOptions);

/// <param name="Skipped">Nazivi linija bez ičega za ispis, koje nisu u PDF-u.</param>
public sealed record RoutePrintPdf(byte[] Content, string FileName, IReadOnlyList<string> Skipped);
