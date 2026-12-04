using System.ComponentModel.DataAnnotations;
using Terminus.Service.Common;

namespace Terminus.WebApi.Contracts.Routes;

/// <summary>Tijelo zahtjeva za PDF jedne ili više linija: vozni red, shema ili oboje.</summary>
public class RoutePdfRequest
{
    /// <summary>Linije redom kojim idu u PDF (najviše 100).</summary>
    [Required]
    public List<Guid>? Ids { get; set; }

    /// <summary>Vozni red linije po tipovima dana (A4 uspravno, na hrvatskom).</summary>
    public bool Timetable { get; set; } = true;

    /// <summary>Shema linije.</summary>
    public bool Diagram { get; set; }

    /// <summary>Format sheme.</summary>
    public PaperSize Paper { get; set; } = PaperSize.A4;

    /// <summary>Jezik sheme.</summary>
    public TimetableLanguage Language { get; set; } = TimetableLanguage.Hr;

    /// <summary>Na shemi minute vožnje uz stanice.</summary>
    public bool ShowMinutes { get; set; }

    public RoutePrintOptions ToOptions() => new(
        Timetable,
        Diagram,
        new RouteDiagramPdfOptions(Paper, Language, ShowMinutes, false));
}
