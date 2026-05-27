using System.ComponentModel.DataAnnotations;

namespace ExamCheatingDetector.API.DTOs;

public class RegisterRequest : SignupRequest
{
    [Required(ErrorMessage = "Role is required.")]
    [RegularExpression("^(Student|Admin)$", ErrorMessage = "Role must be either Student or Admin.")]
    public string Role { get; set; } = string.Empty;
}
