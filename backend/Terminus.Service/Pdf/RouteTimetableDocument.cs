using System.Globalization;
using QuestPDF;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace Terminus.Service.Pdf;

/// <summary>
/// Izgled PDF voznog reda linije (QuestPDF), A4 uspravno: zaglavlje linije, pa
/// svaki tip dana na svojoj stranici sa sivim pojasom i tablicama smjerova.
/// </summary>
internal static class RouteTimetableDocument
{
    private const string DefaultLine = "37474F";
    private const string DefaultLineText = "FFFFFF";
    private const string Band = "#D4D7DA";
    private const string DayNumber = "#ECEEF0";
    private const string Zebra = "#EBEDEF";
    private const string Muted = "#5B6573";

    private const float Accent = 4;
    private const float TableFont = 7.2f;

    /// <summary>Mjesto za logo u zaglavlju; logo se smanji da stane.</summary>
    private const float LogoWidth = 130;
    private const float LogoHeight = 32;

    /// <summary>Udio stupca stanica u širini tablice: široka i uska (smjerovi jedan do drugog).</summary>
    private const float StopShare = 0.25f;
    private const float NarrowStopShare = 0.46f;

    static RouteTimetableDocument()
    {
        // Community licenca; uvjeti su u docs/departures-and-timetables.md.
        Settings.License = LicenseType.Community;
    }

    /// <param name="operatorName">Prijevoznik u napomeni na kraju; null bez napomene.</param>
    /// <param name="logo">Logo iz postavki i je li SVG; u zaglavlju stoji umjesto broja linije. Null bez loga.</param>
    public static byte[] Generate(RouteTimetableSheet sheet, string? operatorName, (byte[] Content, bool IsSvg)? logo = null) =>
        Compose(sheet, operatorName, logo).GeneratePdf();

    public static IDocument Compose(RouteTimetableSheet sheet, string? operatorName, (byte[] Content, bool IsSvg)? logo = null)
    {
        var route = sheet.Route;
        var line = $"#{route.Color ?? DefaultLine}";
        var lineText = $"#{route.TextColor ?? DefaultLineText}";
        var number = route.ShortName ?? route.Code;
        var hasGaps = sheet.Days.Any(d => d.Directions.Any(dir => dir.Blocks.Any(b => b.Any(t => t.Times.Any(m => m is null)))));

        return Document.Create(document => document.Page(page =>
        {
            page.Size(PageSizes.A4);
            page.MarginHorizontal(12, Unit.Millimetre);
            page.MarginTop(12, Unit.Millimetre);
            page.MarginBottom(10, Unit.Millimetre);
            page.DefaultTextStyle(style => style.FontSize(9.75f).FontFamily("Lato").FontColor(Colors.Black).LineHeight(1.2f));

            page.Content().Column(content =>
            {
                content.Item().Element(c => Header(c, sheet, number, line, lineText, logo));

                for (var i = 0; i < sheet.Days.Count; i++)
                {
                    // Svaki tip dana počinje na novoj stranici.
                    if (i > 0)
                    {
                        content.Item().PageBreak();
                    }
                    var day = sheet.Days[i];
                    content.Item().PaddingTop(i == 0 ? 9 : 0).Element(c => Day(c, day, number, line));
                }

                content.Item().PaddingTop(10).DefaultTextStyle(style => style.FontSize(8.25f)).Column(footer =>
                {
                    if (sheet.Idle.Count > 0)
                    {
                        footer.Item().Text($"Ne vozi: {string.Join(", ", sheet.Idle.Select(n => n.ToLower(CultureInfo.CurrentCulture)))}.");
                    }
                    if (hasGaps)
                    {
                        footer.Item().Text("· vožnja tu ne staje");
                    }
                    if (operatorName is not null)
                    {
                        footer.Item().Text($"Prijevoznik: {operatorName.TrimEnd('.')}.");
                    }
                });
            });

            page.Footer().AlignRight().Text(text =>
            {
                text.DefaultTextStyle(style => style.FontSize(6.75f).FontColor(Muted));
                text.CurrentPageNumber();
                text.Span(" / ");
                text.TotalPages();
            });
        }));
    }

    /// <summary>
    /// Naslov dokumenta: sivi pojas s crtom u boji linije lijevo, a desno logo
    /// prijevoznika ili, bez njega, broj linije u boji linije.
    /// </summary>
    private static void Header(
        IContainer container,
        RouteTimetableSheet sheet,
        string number,
        string line,
        string lineText,
        (byte[] Content, bool IsSvg)? logo)
    {
        container.BorderLeft(Accent).BorderColor(line).Background(Band).Row(row =>
        {
            row.RelativeItem().PaddingHorizontal(8).PaddingTop(6).PaddingBottom(5).Column(column =>
            {
                column.Item().Text($"Linija {number} – vozni red").FontSize(18).Bold().LineHeight(1.1f);
                if (sheet.Route.LongName is { } longName)
                {
                    column.Item().Text(longName).FontSize(10.5f);
                }
            });
            if (logo is { } image)
            {
                var box = row.ConstantItem(LogoWidth).PaddingVertical(6).PaddingRight(8).AlignMiddle().AlignRight().Height(LogoHeight);
                if (image.IsSvg)
                {
                    box.Svg(SvgImage.FromText(System.Text.Encoding.UTF8.GetString(image.Content))).FitArea();
                }
                else
                {
                    box.Image(image.Content).FitArea();
                }
            }
            else
            {
                row.AutoItem().MinWidth(46).Background(line).PaddingHorizontal(8).AlignCenter().AlignMiddle()
                    .Text(number).FontSize(18).Bold().FontColor(lineText);
            }
        });
    }

    private static void Day(IContainer container, SheetDay day, string number, string line)
    {
        container.Column(column =>
        {
            column.Item().BorderRight(Accent).BorderColor(line).Background(Band).Row(row =>
            {
                row.RelativeItem().PaddingHorizontal(8).PaddingTop(6).PaddingBottom(4).Column(title =>
                {
                    title.Item().Text(day.Name).FontSize(12).Bold().LineHeight(1.15f);
                    title.Item().Text($"Vrijedi od {Date(day.From)} do {Date(day.To)}").FontSize(8.25f);
                });
                row.AutoItem().MinWidth(46).Background(DayNumber).PaddingHorizontal(8).AlignCenter().AlignMiddle()
                    .Text(number).FontSize(13.5f).Bold();
            });

            if (day.Narrow)
            {
                // Smjerovi s malo vožnji stoje jedan do drugog.
                column.Item().Row(row =>
                {
                    row.Spacing(10.5f);
                    foreach (var direction in day.Directions)
                    {
                        row.RelativeItem().Element(c => Direction(c, direction, RouteTimetableSheetBuilder.Narrow, NarrowStopShare));
                    }
                });
            }
            else
            {
                foreach (var direction in day.Directions)
                {
                    column.Item().Element(c => Direction(c, direction, RouteTimetableSheetBuilder.Columns, StopShare));
                }
            }
        });
    }

    private static void Direction(IContainer container, SheetDirection direction, int columns, float stopShare)
    {
        container.Column(column =>
        {
            for (var b = 0; b < direction.Blocks.Count; b++)
            {
                var block = direction.Blocks[b];
                var first = b == 0;
                // Naslov smjera ostaje uz prvi blok, a blok se ne lomi preko stranice ako stane na iduću.
                column.Item().PaddingTop(7.5f).PreventPageBreak().Column(item =>
                {
                    if (first)
                    {
                        item.Item().PaddingBottom(4).Text($"{direction.From} → {direction.To}").Bold();
                    }
                    item.Item().Element(c => Table(c, direction, block, columns, stopShare));
                });
            }

            foreach (var variant in direction.Variants)
            {
                column.Item().PaddingTop(3).Text(text =>
                {
                    text.DefaultTextStyle(style => style.FontSize(8.25f));
                    text.Span(variant.Mark).Bold();
                    text.Span($" vozi za: {variant.Headsign}");
                });
            }
        });
    }

    /// <summary>
    /// Tablica bloka: stalan broj stupaca (prazni se dopune), pa su vremena svih
    /// blokova poravnata jedno ispod drugog.
    /// </summary>
    private static void Table(IContainer container, SheetDirection direction, IReadOnlyList<SheetTrip> trips, int columns, float stopShare)
    {
        var last = direction.Stops.Count - 1;

        container.DefaultTextStyle(style => style.FontSize(TableFont).LineHeight(1.12f)).Table(table =>
        {
            table.ColumnsDefinition(definition =>
            {
                definition.RelativeColumn(columns * stopShare / (1 - stopShare));
                for (var k = 0; k < columns; k++)
                {
                    definition.RelativeColumn();
                }
            });

            table.Header(header =>
            {
                header.Cell().Element(HeaderCell).Text(string.Empty);
                for (var k = 0; k < columns; k++)
                {
                    header.Cell().Element(HeaderCell).AlignRight().PaddingRight(1.5f).Text(k < trips.Count ? trips[k].Mark ?? string.Empty : string.Empty);
                }
            });

            for (var row = 0; row <= last; row++)
            {
                var end = row == 0 || row == last;
                string background = row % 2 == 1 ? Zebra : "#00FFFFFF";
                var top = row == 0 ? 3 : 0.75f;

                table.Cell().Background(background).PaddingTop(top).PaddingLeft(1.5f).PaddingRight(3)
                    .Text(text => Styled(text.Span(direction.Stops[row]), end));

                for (var k = 0; k < columns; k++)
                {
                    var value = k >= trips.Count ? string.Empty : trips[k].Times[row] is { } seconds ? Time(seconds) : "·";
                    table.Cell().Background(background).PaddingTop(top).PaddingRight(0.75f).AlignRight()
                        .Text(text => Styled(text.Span(value), end));
                }
            }
        });

        static IContainer HeaderCell(IContainer cell) => cell
            .Background(Colors.Black)
            .MinHeight(8.25f)
            .PaddingTop(0.75f)
            .DefaultTextStyle(style => style.FontColor(Colors.White).SemiBold());

        // Krajevi smjera su podebljani.
        static void Styled(TextSpanDescriptor span, bool end)
        {
            if (end)
            {
                span.Bold();
            }
        }
    }

    /// <summary>"7:05"; vožnje iza ponoći (24:10) kao 0:10.</summary>
    private static string Time(int seconds) =>
        $"{seconds / 3600 % 24}:{seconds / 60 % 60:00}";

    private static string Date(DateOnly date) => $"{date.Day}. {date.Month}. {date.Year}.";
}
