namespace ExamCheatingDetector.API.Services;

public static class RiskPolicy
{
    public const decimal StandardAlertThreshold = 10m;
    public const decimal HighAlertThreshold = 20m;
    public const decimal FlagThreshold = 20m;

    public static readonly IReadOnlyDictionary<string, decimal> EventWeights = new Dictionary<string, decimal>
    {
        { "TAB_SWITCH", 3m },
        { "WINDOW_BLUR", 2m },
        { "COPY", 3m },
        { "PASTE", 3m },
        { "RIGHT_CLICK", 1m },
        { "IDLE_TIMEOUT", 4m },
        { "FULLSCREEN_EXIT", 4m },
        { "KEYBOARD_SHORTCUT", 3m },
        { "VISION_MULTIPLE_FACES", 8m },
        { "VISION_MOBILE_PHONE", 8m }
    };

    public static decimal GetWeight(string eventType)
    {
        return EventWeights.GetValueOrDefault(eventType, 1m);
    }

    public static bool IsFlagged(decimal score)
    {
        return score >= FlagThreshold;
    }
}
