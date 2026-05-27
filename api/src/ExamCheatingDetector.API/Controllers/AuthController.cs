using ExamCheatingDetector.API.DTOs;
using ExamCheatingDetector.API.Services;
using Microsoft.AspNetCore.Mvc;

namespace ExamCheatingDetector.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly AuthService _authService;

    public AuthController(AuthService authService)
    {
        _authService = authService;
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Email) ||
            string.IsNullOrWhiteSpace(request.Password))
            return BadRequest(new { message = "Email and password are required." });

        var response = await _authService.LoginAsync(request);

        if (response == null)
            return Unauthorized(new { message = "Invalid email or password." });

        return Ok(response);
    }

    [HttpPost("signup")]
    public async Task<IActionResult> Signup([FromBody] RegisterRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ModelState);

        var response = await _authService.RegisterAsync(request);

        if (response == null)
            return BadRequest(new { message = "Email already exists or role is invalid." });

        return Ok(response);
    }

    [HttpPost("signup/student")]
    public async Task<IActionResult> SignupStudent([FromBody] SignupRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ModelState);

        var registerRequest = new RegisterRequest
        {
            FullName = request.FullName,
            Email = request.Email,
            Password = request.Password,
            Role = "Student"
        };

        var response = await _authService.RegisterAsync(registerRequest);

        if (response == null)
            return BadRequest(new { message = "Email already exists or role is invalid." });

        return Ok(response);
    }

    [HttpPost("signup/admin")]
    public async Task<IActionResult> SignupAdmin([FromBody] SignupRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ModelState);

        var registerRequest = new RegisterRequest
        {
            FullName = request.FullName,
            Email = request.Email,
            Password = request.Password,
            Role = "Admin"
        };

        var response = await _authService.RegisterAsync(registerRequest);

        if (response == null)
            return BadRequest(new { message = "Email already exists or role is invalid." });

        return Ok(response);
    }
}
