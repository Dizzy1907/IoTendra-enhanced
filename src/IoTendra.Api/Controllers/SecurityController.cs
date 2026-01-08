
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using System.Security.Cryptography;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize] // SECURITY: Require authentication for all endpoints
    public class SecurityController : ControllerBase
    {
        private readonly IApplicationDbContext _context;
        private readonly IEmailService _emailService;
        private readonly IAuditLogRepository _auditLog;

        public SecurityController(IApplicationDbContext context, IEmailService emailService, IAuditLogRepository auditLog)
        {
            _context = context;
            _emailService = emailService;
            _auditLog = auditLog;
        }

        [HttpGet("emails")]
        public async Task<IActionResult> GetSecurityEmails()
        {
            var emails = await _context.SecurityEmails
                .Where(e => e.IsActive)
                .OrderBy(e => e.CreatedAt)
                .ToListAsync();

            return Ok(emails);
        }

        [HttpPost("emails")]
        public async Task<IActionResult> AddSecurityEmail([FromBody] AddSecurityEmailRequest request)
        {
            var existingEmail = await _context.SecurityEmails
                .FirstOrDefaultAsync(e => e.Email == request.Email && e.IsActive);

            if (existingEmail != null)
            {
                return BadRequest(new { message = "Email already exists in security list." });
            }

            var securityEmail = new SecurityEmail(request.Email, request.Description);
            _context.SecurityEmails.Add(securityEmail);
            await _context.SaveChangesAsync(HttpContext.RequestAborted);

            await _auditLog.InsertAsync(new AuditLog(
                User.Identity?.Name ?? "Admin", 
                "SECURITY_EMAIL_ADDED", 
                User.Identity?.Name ?? "Admin", 
                $"Added security email: {request.Email}"
            ));

            return Ok(new { message = "Security email added successfully.", email = securityEmail });
        }

        [HttpDelete("emails/{id}")]
        public async Task<IActionResult> RemoveSecurityEmail(Guid id)
        {
            var email = await _context.SecurityEmails.FindAsync(id);
            if (email == null)
            {
                return NotFound(new { message = "Security email not found." });
            }

            email.IsActive = false;
            await _context.SaveChangesAsync(HttpContext.RequestAborted);

            await _auditLog.InsertAsync(new AuditLog(
                User.Identity?.Name ?? "Admin", 
                "SECURITY_EMAIL_REMOVED", 
                User.Identity?.Name ?? "Admin", 
                $"Removed security email: {email.Email}"
            ));

            return Ok(new { message = "Security email removed successfully." });
        }

        [HttpPost("user")]
        public async Task<IActionResult> CreateUser([FromBody] CreateUserRequest request)
        {
            try
            {
                Console.WriteLine($"[CREATE_USER] Request: Username={request.UserName}, Email={request.Email}, RoleId={request.RoleId}");
                
                // Validate username
                if (string.IsNullOrWhiteSpace(request.UserName) || request.UserName.Length < 3 || request.UserName.Length > 50)
                {
                    return BadRequest(new { message = "Username must be between 3 and 50 characters" });
                }
                
                if (!System.Text.RegularExpressions.Regex.IsMatch(request.UserName, @"^[a-zA-Z0-9_-]+$"))
                {
                    return BadRequest(new { message = "Username can only contain letters, numbers, hyphens, and underscores" });
                }
                
                // Validate email
                if (string.IsNullOrWhiteSpace(request.Email))
                {
                    return BadRequest(new { message = "Email is required" });
                }
                
                if (!System.Text.RegularExpressions.Regex.IsMatch(request.Email, @"^[^@\s]+@[^@\s]+\.[^@\s]+$"))
                {
                    return BadRequest(new { message = "Invalid email format" });
                }
                
                // Check if user already exists
                var existingUser = await _context.Users
                    .FirstOrDefaultAsync(u => u.Email == request.Email || u.UserName == request.UserName);
                
                if (existingUser != null)
                {
                    Console.WriteLine($"[CREATE_USER] User already exists");
                    return BadRequest(new { message = "User already exists with this email or username." });
                }

                // Get tenant and role
                var tenant = await _context.Tenants.FirstOrDefaultAsync();
                var role = await _context.Roles.FirstOrDefaultAsync();
                
                // If specific role requested, try to find it
                if (request.RoleId.HasValue && request.RoleId.Value != Guid.Empty)
                {
                    var specificRole = await _context.Roles.FirstOrDefaultAsync(r => r.Id == request.RoleId.Value);
                    if (specificRole != null)
                    {
                        // SECURITY: Prevent creating users with Admin role
                        if (specificRole.Type == RoleType.Admin)
                        {
                            await _auditLog.InsertAsync(new AuditLog(
                                User.Identity?.Name ?? "Unknown",
                                "SECURITY_VIOLATION",
                                request.UserName,
                                $"Attempted to create user {request.UserName} with Admin role (blocked)"
                            ));
                            
                            Console.WriteLine($"[SECURITY] Blocked attempt to create user with Admin role: {request.UserName}");
                            
                            return BadRequest(new { message = "Cannot create users with Admin role. This attempt has been logged." });
                        }
                        
                        role = specificRole;
                    }
                }
                
                if (tenant == null || role == null)
                {
                    Console.WriteLine($"[CREATE_USER] Tenant or role not found. Tenant: {tenant?.Id}, Role: {role?.Id}");
                    return BadRequest(new { message = "System not properly configured - missing tenant or role." });
                }

                Console.WriteLine($"[CREATE_USER] Creating user with Tenant: {tenant.Id}, Role: {role.Id}");
                
                // Generate activation code
                var activationCode = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
                
                // Create new user
                var newUser = new User(request.UserName, request.Email, tenant.Id, role.Id);
                newUser.SetActivationCode(activationCode, DateTime.UtcNow.AddHours(24));
                newUser.SetActivationCode(activationCode, DateTime.UtcNow.AddHours(24));
                
                if (!string.IsNullOrEmpty(request.Preferences))
                {
                    newUser.UpdatePreferences(request.Preferences);
                }

                _context.Users.Add(newUser);
                await _context.SaveChangesAsync(HttpContext.RequestAborted);

                Console.WriteLine($"[CREATE_USER] User created successfully: {newUser.Id}");
                
                // Send activation email
                try
                {
                    await _emailService.SendActivationCodeAsync(request.Email, request.UserName, activationCode);
                    Console.WriteLine($"[CREATE_USER] Activation email sent to: {request.Email}");
                }
                catch (Exception emailEx)
                {
                    Console.WriteLine($"[CREATE_USER] Email sending failed: {emailEx.Message}");
                    // Don't fail the user creation if email fails - user is already created
                }
                
                await _auditLog.InsertAsync(new AuditLog(
                    User.Identity?.Name ?? "Admin", 
                    "USER_CREATED", 
                    User.Identity?.Name ?? "Admin", 
                    $"Created user: {newUser.UserName} ({newUser.Email})"
                ));

                return Ok(new { 
                    message = "User created successfully. Activation email has been sent.",
                    user = new {
                        id = newUser.Id,
                        userName = newUser.UserName,
                        email = newUser.Email,
                        state = newUser.State.ToString()
                    }
                });
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[CREATE_USER] Error: {ex.Message}");
                Console.WriteLine($"[CREATE_USER] Stack: {ex.StackTrace}");
                return StatusCode(500, new { message = "Internal server error", error = ex.Message });
            }
        }

        [HttpGet("users")]
        public async Task<IActionResult> GetUsers()
        {
            var users = await _context.Users
                .Include(u => u.UserRole)
                .Select(u => new {
                    id = u.Id,
                    userName = u.UserName,
                    email = u.Email,
                    role = u.UserRole!.Name,
                    isActive = u.State == UserState.Active,
                    lastLoginAt = u.LastLoginAt,
                    state = u.State.ToString()
                })
                .ToListAsync();

            return Ok(users);
        }

        [HttpGet("roles")]
        public async Task<IActionResult> GetRoles()
        {
            var roles = await _context.Roles
                .Select(r => new {
                    id = r.Id,
                    name = r.Name,
                    description = r.Description
                })
                .ToListAsync();

            return Ok(roles);
        }

        [HttpGet("logs")]
        public async Task<IActionResult> GetLogs()
        {
            // Mock audit logs for now
            var logs = new[]
            {
                new { id = 1, timestamp = DateTime.UtcNow.AddMinutes(-5), user = "admin", action = "User Created", details = "Created user: testuser" },
                new { id = 2, timestamp = DateTime.UtcNow.AddMinutes(-10), user = "admin", action = "Login", details = "Successful login" },
                new { id = 3, timestamp = DateTime.UtcNow.AddMinutes(-15), user = "system", action = "System Start", details = "Application started" }
            };

            return Ok(logs);
        }

        [HttpDelete("user/{id}")]
        public async Task<IActionResult> DeleteUser(Guid id)
        {
            try
            {
                var user = await _context.Users
                    .Include(u => u.UserRole)
                    .FirstOrDefaultAsync(u => u.Id == id);

                if (user == null)
                {
                    // DEBUGGING: Return all available users to see why ID is missing
                    var allUsers = await _context.Users.Select(u => new { u.UserName, u.Id }).ToListAsync();
                    var userList = string.Join(", ", allUsers.Select(u => $"{u.UserName} ({u.Id})"));
                    Console.WriteLine($"[DELETE_USER_DEBUG] Target ID: {id}. Available: {userList}");
                    
                    return NotFound(new { message = $"User not found with ID {id}. Available Users in DB: {userList}" });
                }

                // SECURITY: Prevent deleting admin users
                if (user.UserRole?.Type == RoleType.Admin)
                {
                    await _auditLog.InsertAsync(new AuditLog(
                        User.Identity?.Name ?? "Unknown",
                        "SECURITY_VIOLATION",
                        user.UserName,
                        $"Attempted to delete Admin user {user.UserName} (blocked)"
                    ));
                    
                    Console.WriteLine($"[SECURITY] Blocked attempt to delete Admin user {user.UserName} by {User.Identity?.Name ?? "Unknown"}");
                    
                    return BadRequest(new { message = "Cannot delete Admin users. This attempt has been logged." });
                }

                _context.Users.Remove(user);
                await _context.SaveChangesAsync(HttpContext.RequestAborted);

                Console.WriteLine($"[DELETE_USER] User deleted: {user.UserName} ({user.Email})");
                
                await _auditLog.InsertAsync(new AuditLog(
                    User.Identity?.Name ?? "Admin", 
                    "USER_DELETED", 
                    User.Identity?.Name ?? "Admin", 
                    $"Deleted user: {user.UserName}"
                ));

                return Ok(new { message = "User deleted successfully." });
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[DELETE_USER] Error: {ex.Message}");
                return StatusCode(500, new { message = "Failed to delete user.", error = ex.Message });
            }
        }

        public class AddSecurityEmailRequest
        {
            public string Email { get; set; } = string.Empty;
            public string Description { get; set; } = string.Empty;
        }

        public class CreateUserRequest
        {
            public string UserName { get; set; } = string.Empty;
            public string Email { get; set; } = string.Empty;
            public Guid? RoleId { get; set; } // Make optional
            public string? Preferences { get; set; }
        }

        [HttpPut("user/{id}/preferences")]
        public async Task<IActionResult> UpdateUserPreferences(Guid id, [FromBody] UpdateUserPreferencesRequest request)
        {
            var user = await _context.Users.FindAsync(id);
            if (user == null) return NotFound(new { message = "User not found" });

            if (!string.IsNullOrEmpty(request.Preferences))
            {
                user.UpdatePreferences(request.Preferences);
                await _context.SaveChangesAsync(HttpContext.RequestAborted);
            }

            
            await _auditLog.InsertAsync(new AuditLog(
                User.Identity?.Name ?? "Admin", 
                "USER_PREFS_UPDATED", 
                User.Identity?.Name ?? "Admin", 
                $"Updated preferences for user: {user.UserName}"
            ));

            return Ok(new { message = "Preferences updated successfully" });
        }

        public class UpdateUserPreferencesRequest
        {
            public string Preferences { get; set; } = string.Empty;
        }

        [HttpPut("user/{id}")]
        public async Task<IActionResult> UpdateUser(Guid id, [FromBody] UpdateUserRequest request)
        {
            try
            {
                var user = await _context.Users
                    .Include(u => u.UserRole)
                    .FirstOrDefaultAsync(u => u.Id == id);

                if (user == null)
                {
                    return NotFound(new { message = "User not found" });
                }

                // Update role if specified
                if (request.RoleId.HasValue && request.RoleId.Value != Guid.Empty)
                {
                    var newRole = await _context.Roles.FirstOrDefaultAsync(r => r.Id == request.RoleId.Value);
                    if (newRole != null)
                    {
                        // SECURITY: Prevent assigning Admin role
                        if (newRole.Type == RoleType.Admin)
                        {
                            // Log the unauthorized attempt
                            await _auditLog.InsertAsync(new AuditLog(
                                User.Identity?.Name ?? "Unknown",
                                "SECURITY_VIOLATION",
                                user.UserName,
                                $"Attempted to assign Admin role to user {user.UserName} (blocked)"
                            ));
                            
                            Console.WriteLine($"[SECURITY] Blocked attempt to assign Admin role to user {user.UserName} by {User.Identity?.Name ?? "Unknown"}");
                            
                            return BadRequest(new { message = "Cannot assign Admin role to users. This attempt has been logged." });
                        }
                        
                        user.UpdateRole(newRole.Id);
                    }
                }

                // Update preferences (allowedRoomIds for Child users)
                if (request.AllowedRoomIds != null)
                {
                    // Parse existing or create new preferences
                    var prefs = new Dictionary<string, object>();
                    if (!string.IsNullOrEmpty(user.Preferences))
                    {
                        try
                        {
                            prefs = System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, object>>(user.Preferences) 
                                ?? new Dictionary<string, object>();
                        }
                        catch { }
                    }
                    
                    // Store as string array for proper JSON serialization
                    prefs["allowedRoomIds"] = request.AllowedRoomIds.ToArray();
                    
                    // Set child theme if user role is Child
                    var childRole = await _context.Roles.FirstOrDefaultAsync(r => r.Name == "Child");
                    if (childRole != null && user.RoleId == childRole.Id)
                    {
                        prefs["theme"] = "child";
                    }
                    
                    var prefsJson = System.Text.Json.JsonSerializer.Serialize(prefs);
                    Console.WriteLine($"[UPDATE_USER] Saving preferences: {prefsJson}");
                    user.UpdatePreferences(prefsJson);
                }

                await _context.SaveChangesAsync(HttpContext.RequestAborted);

                await _auditLog.InsertAsync(new AuditLog(
                    User.Identity?.Name ?? "Admin", 
                    "USER_UPDATED", 
                    User.Identity?.Name ?? "Admin", 
                    $"Updated user: {user.UserName}"
                ));

                return Ok(new { 
                    message = "User updated successfully",
                    user = new {
                        id = user.Id,
                        userName = user.UserName,
                        email = user.Email,
                        role = user.UserRole?.Name ?? "Unknown"
                    }
                });
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[UPDATE_USER] Error: {ex.Message}");
                return StatusCode(500, new { message = "Failed to update user", error = ex.Message });
            }
        }

        [HttpGet("user/{id}")]
        public async Task<IActionResult> GetUser(Guid id)
        {
            var user = await _context.Users
                .Include(u => u.UserRole)
                .FirstOrDefaultAsync(u => u.Id == id);

            if (user == null)
            {
                return NotFound(new { message = "User not found" });
            }

            // Parse allowedRoomIds from preferences
            string[] allowedRoomIds = Array.Empty<string>();
            if (!string.IsNullOrEmpty(user.Preferences))
            {
                try
                {
                    using var doc = System.Text.Json.JsonDocument.Parse(user.Preferences);
                    if (doc.RootElement.TryGetProperty("allowedRoomIds", out var roomsElement))
                    {
                        if (roomsElement.ValueKind == System.Text.Json.JsonValueKind.Array)
                        {
                            allowedRoomIds = roomsElement.EnumerateArray()
                                .Select(e => e.GetString() ?? "")
                                .Where(s => !string.IsNullOrEmpty(s))
                                .ToArray();
                        }
                    }
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"[GET_USER] Failed to parse preferences: {ex.Message}");
                }
            }

            Console.WriteLine($"[GET_USER] User {user.UserName} has allowedRoomIds: [{string.Join(", ", allowedRoomIds)}]");

            return Ok(new {
                id = user.Id,
                userName = user.UserName,
                email = user.Email,
                roleId = user.RoleId,
                role = user.UserRole?.Name ?? "Unknown",
                allowedRoomIds = allowedRoomIds,
                preferences = user.Preferences
            });
        }

        public class UpdateUserRequest
        {
            public Guid? RoleId { get; set; }
            public string[]? AllowedRoomIds { get; set; }
        }
    }
}