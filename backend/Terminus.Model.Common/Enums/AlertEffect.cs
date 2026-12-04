using System.Text.Json.Serialization;

namespace Terminus.Model.Common.Enums;

/// <summary>Posljedica za putnike (GTFS-RT Alert.Effect); vrijednosti su iste kao u specifikaciji.</summary>
[JsonConverter(typeof(JsonStringEnumConverter<AlertEffect>))]
public enum AlertEffect : short
{
    NoService = 1,
    ReducedService = 2,
    SignificantDelays = 3,
    Detour = 4,
    AdditionalService = 5,
    ModifiedService = 6,
    OtherEffect = 7,
    UnknownEffect = 8,
    StopMoved = 9,
    NoEffect = 10,
    AccessibilityIssue = 11
}
