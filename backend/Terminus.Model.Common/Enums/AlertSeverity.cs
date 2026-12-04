using System.Text.Json.Serialization;

namespace Terminus.Model.Common.Enums;

/// <summary>Ozbiljnost obavijesti (GTFS-RT Alert.SeverityLevel); vrijednosti su iste kao u specifikaciji.</summary>
[JsonConverter(typeof(JsonStringEnumConverter<AlertSeverity>))]
public enum AlertSeverity : short
{
    UnknownSeverity = 1,
    Info = 2,
    Warning = 3,
    Severe = 4
}
