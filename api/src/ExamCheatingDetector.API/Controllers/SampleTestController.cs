using ExamCheatingDetector.API.DTOs;
using ExamCheatingDetector.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ExamCheatingDetector.API.Controllers;

[ApiController]
[Route("api/sample-test")]
[Authorize(Roles = "Student")]
public class SampleTestController : ControllerBase
{
    private readonly SampleTestService _sampleTestService;

    public SampleTestController(SampleTestService sampleTestService)
    {
        _sampleTestService = sampleTestService;
    }

    [HttpGet("questions")]
    public IActionResult GetQuestions()
    {
        return Ok(_sampleTestService.GetSampleTest());
    }

    [HttpPost("submit")]
    public IActionResult Submit([FromBody] SampleTestSubmitRequest? request)
    {
        if (request == null)
            return BadRequest(new { message = "Submission payload is required." });

        return Ok(_sampleTestService.SubmitAnswers(request));
    }
}
