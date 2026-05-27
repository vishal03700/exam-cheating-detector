using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using ExamCheatingDetector.API.Data;
using ExamCheatingDetector.API.DTOs;
using ExamCheatingDetector.API.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace ExamCheatingDetector.API.Services;

public class AuthService
{
    private readonly AppDbContext _db;
    private readonly IConfiguration _config;

    public AuthService(AppDbContext db, IConfiguration config)
    {
        _db = db;
        _config = config;
    }

    public async Task<LoginResponse?> LoginAsync(LoginRequest request)
    {
        // First check if user is an admin
        var admin = await _db.Admins
            .FirstOrDefaultAsync(a => a.Email == request.Email);

        if (admin != null)
        {
            bool adminPasswordValid = await VerifyPasswordAsync(request.Password, admin.Password, admin);
            if (!adminPasswordValid) return null;

            var adminToken = GenerateToken(admin);

            return new LoginResponse
            {
                Token    = adminToken,
                Role     = admin.Role,
                FullName = admin.FullName,
                UserId   = admin.Id
            };
        }

        // Then check if user is a regular user
        var user = await _db.Users
            .FirstOrDefaultAsync(u => u.Email == request.Email);

        if (user == null) return null;

        bool userPasswordValid = await VerifyPasswordAsync(request.Password, user.Password, user);
        if (!userPasswordValid) return null;

        var userToken = GenerateToken(user);

        return new LoginResponse
        {
            Token    = userToken,
            Role     = user.Role,
            FullName = user.FullName,
            UserId   = user.Id
        };
    }

    public async Task<LoginResponse?> RegisterAsync(RegisterRequest request)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();

        if (await _db.Admins.AnyAsync(a => a.Email.ToLower() == normalizedEmail) ||
            await _db.Users.AnyAsync(u => u.Email.ToLower() == normalizedEmail))
        {
            return null;
        }

        var passwordHash = BCrypt.Net.BCrypt.HashPassword(request.Password);

        if (string.Equals(request.Role, "Admin", StringComparison.OrdinalIgnoreCase))
        {
            var admin = new Admin
            {
                FullName = request.FullName.Trim(),
                Email = request.Email.Trim(),
                Password = passwordHash,
                Role = "Admin",
                CreatedAt = DateTime.UtcNow
            };

            _db.Admins.Add(admin);
            await _db.SaveChangesAsync();

            return new LoginResponse
            {
                Token = GenerateToken(admin),
                Role = admin.Role,
                FullName = admin.FullName,
                UserId = admin.Id
            };
        }

        if (string.Equals(request.Role, "Student", StringComparison.OrdinalIgnoreCase))
        {
            var user = new User
            {
                FullName = request.FullName.Trim(),
                Email = request.Email.Trim(),
                Password = passwordHash,
                Role = "Student",
                CreatedAt = DateTime.UtcNow
            };

            _db.Users.Add(user);
            await _db.SaveChangesAsync();

            return new LoginResponse
            {
                Token = GenerateToken(user),
                Role = user.Role,
                FullName = user.FullName,
                UserId = user.Id
            };
        }

        return null;
    }

    private async Task<bool> VerifyPasswordAsync(string plainTextPassword, string storedPassword, dynamic user)
    {
        if (string.IsNullOrWhiteSpace(storedPassword))
            return false;

        if (!IsPotentialBcryptHash(storedPassword))
        {
            if (storedPassword == plainTextPassword)
            {
                var newHash = BCrypt.Net.BCrypt.HashPassword(plainTextPassword);
                user.Password = newHash;
                await _db.SaveChangesAsync();
                return true;
            }

            return false;
        }

        try
        {
            return BCrypt.Net.BCrypt.Verify(plainTextPassword, storedPassword);
        }
        catch (Exception)
        {
            return false;
        }
    }

    private static bool IsPotentialBcryptHash(string hash)
    {
        return hash.StartsWith("$2a$") || hash.StartsWith("$2b$") || hash.StartsWith("$2y$");
    }

    private string GenerateToken(dynamic user)
    {
        var key   = new SymmetricSecurityKey(
                        Encoding.UTF8.GetBytes(_config["Jwt:Key"]!));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Email,          user.Email),
            new Claim(ClaimTypes.Role,           user.Role)
        };

        var token = new JwtSecurityToken(
            issuer:             _config["Jwt:Issuer"],
            audience:           _config["Jwt:Audience"],
            claims:             claims,
            expires:            DateTime.UtcNow.AddHours(8),
            signingCredentials: creds
        );

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
