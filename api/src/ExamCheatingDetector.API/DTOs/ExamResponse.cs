namespace ExamCheatingDetector.API.DTOs;

public class ExamResponse
{
    public int Id { get; set; }
    public int StudentId { get; set; }
    public string StudentName { get; set; } = string.Empty;
    public DateTime StartTime { get; set; }
    public DateTime? EndTime { get; set; }
    public int? DurationSeconds { get; set; }
    public decimal RiskScore { get; set; }
    public bool IsFlagged { get; set; }
    public string? LatestActivityType { get; set; }
    public string? LatestActivityDetail { get; set; }
    public DateTime? LatestActivityAt { get; set; }
    public string Status { get; set; } = string.Empty;
}
