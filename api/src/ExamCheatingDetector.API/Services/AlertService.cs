using ExamCheatingDetector.API.DTOs;
using ExamCheatingDetector.API.Repositories;

namespace ExamCheatingDetector.API.Services;

public class AlertService
{
    private readonly AlertRepository _alertRepository;

    public AlertService(AlertRepository alertRepository)
    {
        _alertRepository = alertRepository;
    }

    public async Task<List<AlertResponse>> GetAllAlertsAsync()
    {
        var alerts = await _alertRepository.GetAllAlertsAsync();

        return alerts.Select(a => new AlertResponse
        {
            Id              = a.Id,
            ExamId          = a.ExamId,
            Message         = a.Message,
            Severity        = a.Severity,
            IsAcknowledged  = a.IsAcknowledged,
            CreatedAt       = a.CreatedAt
        }).ToList();
    }

    public async Task<List<AlertResponse>> GetAlertsByExamAsync(int examId)
    {
        var alerts = await _alertRepository.GetAlertsByExamAsync(examId);

        return alerts.Select(a => new AlertResponse
        {
            Id              = a.Id,
            ExamId          = a.ExamId,
            Message         = a.Message,
            Severity        = a.Severity,
            IsAcknowledged  = a.IsAcknowledged,
            CreatedAt       = a.CreatedAt
        }).ToList();
    }

    public async Task<AlertResponse?> AcknowledgeAlertAsync(int alertId)
    {
        var alert = await _alertRepository.AcknowledgeAlertAsync(alertId);

        if (alert == null) return null;

        return new AlertResponse
        {
            Id              = alert.Id,
            ExamId          = alert.ExamId,
            Message         = alert.Message,
            Severity        = alert.Severity,
            IsAcknowledged  = alert.IsAcknowledged,
            CreatedAt       = alert.CreatedAt
        };
    }
}
