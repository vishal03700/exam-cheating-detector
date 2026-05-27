using System.Security.Claims;
using ExamCheatingDetector.API.DTOs;
using ExamCheatingDetector.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ExamCheatingDetector.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class ExamController : ControllerBase
{
    private readonly ExamService _examService;

    public ExamController(ExamService examService)
    {
        _examService = examService;
    }

    // POST api/exam/start
    [HttpPost("start")]
    [Authorize(Roles = "Student")]
    public async Task<IActionResult> StartExam()
    {
        var studentId = GetStudentId();
        if (studentId == 0)
            return Unauthorized(new { message = "Invalid token." });

        try
        {
            var exam = await _examService.StartExamAsync(studentId);
            return Ok(exam);
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new { message = ex.Message });
        }
    }

    // PATCH api/exam/{examId}/end
    [HttpPatch("{examId}/end")]
    [Authorize(Roles = "Student")]
    public async Task<IActionResult> EndExam(int examId)
    {
        var studentId = GetStudentId();
        if (studentId == 0)
            return Unauthorized(new { message = "Invalid token." });

        var exam = await _examService.EndExamAsync(examId, studentId);

        if (exam == null)
            return NotFound(new { message = "Exam not found or already completed." });

        return Ok(exam);
    }

    // GET api/exam/{examId}
    [HttpGet("{examId}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetExam(int examId)
    {
        var exam = await _examService.GetExamAsync(examId);

        if (exam == null)
            return NotFound(new { message = "Exam not found." });

        return Ok(exam);
    }

    // GET api/exam
    [HttpGet]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetAllExams()
    {
        var exams = await _examService.GetAllExamsAsync();
        return Ok(exams);
    }

    // GET api/exam/active
    [HttpGet("active")]
    [Authorize(Roles = "Student")]
    public async Task<IActionResult> GetActiveExam()
    {
        var studentId = GetStudentId();
        if (studentId == 0)
            return Unauthorized(new { message = "Invalid token." });

        var exam = await _examService.GetActiveExamByStudentAsync(studentId);

        if (exam == null)
            return NotFound(new { message = "No active exam found." });

        return Ok(exam);
    }

    private int GetStudentId()
    {
        var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        return int.TryParse(claim, out var id) ? id : 0;
    }
}
