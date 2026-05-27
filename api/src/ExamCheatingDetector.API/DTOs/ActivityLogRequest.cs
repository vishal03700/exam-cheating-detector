using System.ComponentModel.DataAnnotations;

namespace ExamCheatingDetector.API.DTOs;

public class ActivityLogRequest
{
    [Range(1, int.MaxValue, ErrorMessage = "ExamId must be greater than 0.")]
    public int ExamId { get; set; }

    [Required(ErrorMessage = "EventType is required.")]
    public string EventType { get; set; } = string.Empty;

    public string? EventDetail { get; set; }
}
