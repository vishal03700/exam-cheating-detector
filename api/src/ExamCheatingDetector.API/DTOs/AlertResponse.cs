namespace ExamCheatingDetector.API.DTOs;

public class AlertResponse
{
    public int Id { get; set; }
    public int ExamId { get; set; }
    public string Message { get; set; } = string.Empty;
    public string Severity { get; set; } = string.Empty;
    public bool IsAcknowledged { get; set; }
    public DateTime CreatedAt { get; set; }
}
