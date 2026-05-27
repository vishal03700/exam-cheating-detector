# Database Schema Changes: Separate Admins and Users Tables

## Overview

This document describes the changes made to separate admin and user authentication into distinct database tables instead of using a single shared `Users` table with a `Role` column.

## Changes Made

### 1. New Admin Model

**File:** `Models/Admin.cs`

Created a new `Admin` model with the same structure as `User` but with a default role of "Admin":

```csharp
namespace ExamCheatingDetector.API.Models;

public class Admin
{
    public int Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public string Role { get; set; } = "Admin";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
```

### 2. Updated AppDbContext

**File:** `Data/AppDbContext.cs`

Added `Admins` DbSet to the database context:

```csharp
public DbSet<Admin> Admins { get; set; }
public DbSet<User> Users { get; set; }
// ... other DbSets
```

### 3. Updated AuthService

**File:** `Services/AuthService.cs`

Modified the `LoginAsync` method to check both tables during login:
- First checks the `Admins` table
- Falls back to `Users` table if no admin found

```csharp
public async Task<LoginResponse?> LoginAsync(LoginRequest request)
{
    // First check if user is an admin
    var admin = await _db.Admins
        .FirstOrDefaultAsync(a => a.Email == request.Email);

    if (admin != null)
    {
        bool adminPasswordValid = BCrypt.Net.BCrypt.Verify(request.Password, admin.Password);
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

    bool userPasswordValid = BCrypt.Net.BCrypt.Verify(request.Password, user.Password);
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
```

Also updated the `GenerateToken` method to accept dynamic types:

```csharp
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
```

### 4. Updated LoginResponse DTO

**File:** `DTOs/LoginResponse.cs`

Added `UserId` field to identify whether the logged-in entity is an admin or user:

```csharp
namespace ExamCheatingDetector.API.DTOs;

public class LoginResponse
{
    public string Token { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public int UserId { get; set; }
}
```

### 5. Database Migration

**Migration File:** `Migrations/20260428090000_AddAdminsTable.cs`

Applied migration to create the `Admins` table:

```sql
CREATE TABLE [Admins] (
    [Id] int NOT NULL IDENTITY,
    [FullName] nvarchar(max) NOT NULL,
    [Email] nvarchar(max) NOT NULL,
    [Password] nvarchar(max) NOT NULL,
    [Role] nvarchar(max) NOT NULL,
    [CreatedAt] datetime2 NOT NULL,
    CONSTRAINT [PK_Admins] PRIMARY KEY ([Id])
);
```

## Database Schema

### Users Table (Existing)

| Column     | Type          | Constraints |
|------------|---------------|-------------|
| Id         | int           | PRIMARY KEY, IDENTITY |
| FullName   | nvarchar(max) | NOT NULL |
| Email      | nvarchar(max) | NOT NULL |
| Password   | nvarchar(max) | NOT NULL |
| Role       | nvarchar(max) | NOT NULL |
| CreatedAt  | datetime2     | NOT NULL |

### Admins Table (New)

| Column     | Type          | Constraints |
|------------|---------------|-------------|
| Id         | int           | PRIMARY KEY, IDENTITY |
| FullName   | nvarchar(max) | NOT NULL |
| Email      | nvarchar(max) | NOT NULL |
| Password   | nvarchar(max) | NOT NULL |
| Role       | nvarchar(max) | NOT NULL (default: 'Admin') |
| CreatedAt  | datetime2     | NOT NULL |

## Login Flow

```
1. User submits login request (email + password)
2. System checks Admins table for email
   ├── If found → validate password → return admin token
   └── If not found → check Users table
3. System checks Users table for email
   ├── If found → validate password → return user token
   └── If not found → return null (invalid credentials)
```

## Files Modified

| File | Action |
|------|--------|
| `Models/Admin.cs` | Created |
| `Models/User.cs` | No changes |
| `Data/AppDbContext.cs` | Added `Admins` DbSet |
| `Services/AuthService.cs` | Updated login logic |
| `DTOs/LoginResponse.cs` | Added `UserId` field |
| `Migrations/20260428090000_AddAdminsTable.cs` | Created |
| `Migrations/20260428090000_AddAdminsTable.Designer.cs` | Created |
| `Migrations/AppDbContextModelSnapshot.cs` | Updated |

## How to Add an Admin

To add an admin user directly to the database, use SQL:

```sql
INSERT INTO [Admins] ([FullName], [Email], [Password], [Role], [CreatedAt])
VALUES (
    'Admin Name',
    'admin@example.com',
    -- BCrypt hashed password
    '$2a$10$...',
    'Admin',
    GETUTCDATE()
);
```

Or use the application registration endpoint (if implemented) with admin privileges.