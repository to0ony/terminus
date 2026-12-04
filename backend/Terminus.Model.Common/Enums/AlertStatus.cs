using System.Text.Json.Serialization;

namespace Terminus.Model.Common.Enums;

/// <summary>Je li obavijest samo spremljena ili objavljena (u javnom feedu i na javnim stranicama).</summary>
[JsonConverter(typeof(JsonStringEnumConverter<AlertStatus>))]
public enum AlertStatus : short
{
    Draft = 0,
    Published = 1
}

/// <summary>Stanje obavijesti u trenutku upita, iz statusa i razdoblja.</summary>
[JsonConverter(typeof(JsonStringEnumConverter<AlertState>))]
public enum AlertState
{
    /// <summary>Skica; nije javna.</summary>
    Draft,

    /// <summary>Objavljena, a neko razdoblje vrijedi sada.</summary>
    Active,

    /// <summary>Objavljena, a prvo sljedeće razdoblje tek počinje.</summary>
    Upcoming,

    /// <summary>Objavljena, a sva razdoblja su završila.</summary>
    Ended
}
