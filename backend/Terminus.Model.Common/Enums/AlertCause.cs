using System.Text.Json.Serialization;

namespace Terminus.Model.Common.Enums;

/// <summary>Uzrok obavijesti (GTFS-RT Alert.Cause); vrijednosti su iste kao u specifikaciji.</summary>
[JsonConverter(typeof(JsonStringEnumConverter<AlertCause>))]
public enum AlertCause : short
{
    UnknownCause = 1,
    OtherCause = 2,
    TechnicalProblem = 3,
    Strike = 4,
    Demonstration = 5,
    Accident = 6,
    Holiday = 7,
    Weather = 8,
    Maintenance = 9,
    Construction = 10,
    PoliceActivity = 11,
    MedicalEmergency = 12,
    SpecialEvent = 13
}
