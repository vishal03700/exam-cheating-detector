using ExamCheatingDetector.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ExamCheatingDetector.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class AlertsController : ControllerBase
{
    private readonly AlertService _alertService;

    public AlertsController(AlertService alertService)
    {
        _alertService = alertService;
    }

    // GET api/alerts
    [HttpGet]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetAllAlerts()
    {
        var alerts = await _alertService.GetAllAlertsAsync();
        return Ok(alerts);
    }

    // GET api/alerts/exam/{examId}
    [HttpGet("exam/{examId}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetAlertsByExam(int examId)
    {
        var alerts = await _alertService.GetAlertsByExamAsync(examId);
        return Ok(alerts);
    }

    // PATCH api/alerts/{alertId}/ack
    [HttpPatch("{alertId}/ack")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> AcknowledgeAlert(int alertId)
    {
        var alert = await _alertService.AcknowledgeAlertAsync(alertId);

        if (alert == null)
            return NotFound(new { message = "Alert not found." });

        return Ok(alert);
    }
}
