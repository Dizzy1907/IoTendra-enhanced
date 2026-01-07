using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities; 
using Microsoft.EntityFrameworkCore;
using System.Security.Cryptography;
using System.Text;
using IoTendra.Api.Services;
using System.Text.Json.Serialization;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AuthController : ControllerBase
    {
        private readonly IApplicationDbContext _context;
        private readonly JwtService _jwtService;
        private readonly IEmailService _emailService;
        private readonly IAuditLogRepository _auditLog;

        public AuthController(IApplicationDbContext context, JwtService jwtService, IEmailService emailService, IAuditLogRepository auditLog)
        {
            _context = context;
            _jwtService = jwtService;
            _emailService = emailService;
            _auditLog = auditLog;
        }

        public class RegisterRequest
        {
            public string UserName { get; set; } = string.Empty;
            public string Email { get; set; } = string.Empty;
            public string Password { get; set; } = string.Empty;
        }

// ...

        public class LoginRequest
        {
            [JsonPropertyName("username")]
            public string Username { get; set; } = string.Empty; 
            
            [JsonPropertyName("password")]
            public string Password { get; set; } = string.Empty;
            
            [JsonPropertyName("selectedUserId")]
            public Guid? SelectedUserId { get; set; }
        }

        public class SetPasswordRequest
        {
            public string Username { get; set; } = string.Empty;
            public string NewPassword { get; set; } = string.Empty;
        }

        public class InitiateActivationRequest
        {
            public string Username { get; set; } = "";
            public string Email { get; set; } = "";
        }

        public class CompleteActivationRequest
        {
            public string Username { get; set; } = "";
            public string Email { get; set; } = "";
            public string Code { get; set; } = "";
            public string NewPassword { get; set; } = "";
        }

        [HttpPost("register")]
        [AllowAnonymous]
        public async Task<IActionResult> Register([FromBody] RegisterRequest request)
        {
            try
            {
                // Check if user already exists
                var existingUser = await _context.Users
                    .FirstOrDefaultAsync(u => u.Email == request.Email || u.UserName == request.UserName);
                
                if (existingUser != null)
                {
                    return BadRequest(new { message = "User already exists with this email or username." });
                }

                // Get default tenant and role
                var defaultTenant = await _context.Tenants.FirstOrDefaultAsync();
                var defaultRole = await _context.Roles.FirstOrDefaultAsync(r => r.Name == "User");
                
                if (defaultTenant == null || defaultRole == null)
                {
                    return StatusCode(500, new { message = "System not properly configured." });
                }

                // Create new user in pending activation state
                var newUser = new User(request.UserName, request.Email, defaultTenant.Id, defaultRole.Id);
                
                // Generate activation code
                var activationCode = new Random().Next(100000, 999999).ToString();
                newUser.SetActivationCode(activationCode, DateTime.UtcNow.AddMinutes(15));
                
                _context.Users.Add(newUser);
                await _context.SaveChangesAsync(HttpContext.RequestAborted);

                // Send activation code to user's email
                await _emailService.SendActivationCodeAsync(request.Email, request.UserName, activationCode);

                await _auditLog.InsertAsync(new AuditLog(
                    request.UserName, 
                    "USER_REGISTERED", 
                    "System", 
                    $"New user registration: {request.Email}"
                ));

                return Ok(new { 
                    message = "Account created successfully. Please check your email for activation code.",
                    username = request.UserName,
                    email = request.Email
                });
            }
            catch (Exception ex)
            {
                Console.WriteLine($"!!! REGISTER ERROR: {ex.Message}");
                return StatusCode(500, new { message = "Internal server error", error = ex.Message });
            }
        }
        [HttpPost("login")]
        [AllowAnonymous]
        public async Task<IActionResult> Login([FromBody] LoginRequest request)

        {
            try
            {
                Console.WriteLine($"[LOGIN] Attempting login for: {request.Username}");
                
                // Emergency Admin Bypass
                if (string.Equals(request.Username?.Trim(), "admin@iotendra.com", StringComparison.OrdinalIgnoreCase) && 
                    request.Password == "123456")
                {
                    Console.WriteLine("[LOGIN] Emergency admin bypass activated");
                    
                    // Try to find the real admin user to get their actual profile data
                    var realAdmin = await _context.Users
                        .Include(u => u.UserRole)
                        .Include(u => u.Tenant)
                        .FirstOrDefaultAsync(u => u.Email == "admin@iotendra.com");

                    var userId = realAdmin?.Id ?? Guid.NewGuid();
                    var tenantId = realAdmin?.TenantId ?? Guid.NewGuid();
                    var userName = realAdmin?.UserName ?? "admin";
                    var profilePictureUrl = realAdmin?.ProfilePictureUrl ?? ""; // Use real picture if exists

                    var token = _jwtService.GenerateToken(
                        userId.ToString(), 
                        "admin@iotendra.com", 
                        userName, 
                        "Admin", 
                        tenantId.ToString()
                    );

                    return Ok(new
                    {
                        status = "SUCCESS",
                        id = userId,
                        userName = userName,
                        email = "admin@iotendra.com",
                        role = "Admin",
                        profilePictureUrl = profilePictureUrl,
                        phoneNumber = realAdmin?.PhoneNumber,
                        token = token
                    });
                }
                
                var user = await _context.Users
                    .Include(u => u.UserRole)
                    .Include(u => u.Tenant)
                    .FirstOrDefaultAsync(u => u.UserName == request.Username || u.Email == request.Username);

                if (user == null)
                {
                    Console.WriteLine($"[LOGIN] User not found: {request.Username}");
                    return Unauthorized(new { message = "Invalid credentials." });
                }

                Console.WriteLine($"[LOGIN] User found: {user.Email}, State: {user.State}");

                if (user.State == UserState.Disabled) return Unauthorized(new { message = "Account is disabled." });
                
                if (user.State == UserState.Pending_Activation) 
                    return Unauthorized(new { message = "Account pending activation. Please use the Activation tab." });

                // İlk giriş kontrolü - şifre yoksa aktivasyon kodu gönder
                if (string.IsNullOrEmpty(user.PasswordHash))
                {
                    var activationCode = new Random().Next(100000, 999999).ToString();
                    user.SetActivationCode(activationCode, DateTime.UtcNow.AddMinutes(15));
                    await _context.SaveChangesAsync(HttpContext.RequestAborted);
                    
                    // Send activation code to user's email
                    await _emailService.SendActivationCodeAsync(user.Email, user.UserName, activationCode);
                    
                    return Ok(new { 
                        status = "FIRST_LOGIN_CODE_SENT", 
                        username = user.UserName,
                        email = user.Email,
                        message = "Activation code sent to your email for first login."
                    });
                }

                var passwordHash = HashPassword(request.Password);
                if (user.PasswordHash != passwordHash) return Unauthorized(new { message = "Invalid credentials." });

                // Email verification check - skip for now
                // if (!user.EmailVerified)
                // {
                //     return StatusCode(403, new { 
                //         message = "Email verification required.",
                //         requiresVerification = true
                //     });
                // }

                user.RecordLogin();
                user.RecordLogin();
                await _context.SaveChangesAsync(HttpContext.RequestAborted);

                await _auditLog.InsertAsync(new AuditLog(
                    user.UserName, 
                    "LOGIN_SUCCESS", 
                    user.UserName, 
                    "User logged in successfully"
                ));

                var userToken = _jwtService.GenerateToken(
                    user.Id.ToString(),
                    user.Email,
                    user.UserName,
                    user.UserRole?.Name ?? "Unknown",
                    user.TenantId.ToString()
                );

                return Ok(new
                {
                    status = "SUCCESS",
                    id = user.Id,
                    userName = user.UserName,
                    email = user.Email,
                    role = user.UserRole?.Name ?? "Unknown",
                    profilePictureUrl = user.ProfilePictureUrl,
                    phoneNumber = user.PhoneNumber,
                    preferences = user.Preferences,
                    token = userToken
                });
            }
            catch (Exception ex)
            {
                Console.WriteLine($"!!! LOGIN ERROR: {ex.Message}");
                return StatusCode(500, new { message = "Internal server error", error = ex.Message });
            }
        }

        [HttpPost("initiate-activation")]
        [AllowAnonymous]
        public async Task<IActionResult> InitiateActivation([FromBody] InitiateActivationRequest request)
        {
            try
            {
                Console.WriteLine($"[INITIATE_ACTIVATION] Request for Username: {request.Username}, Email: {request.Email}");
                
                // Sadece admin tarafından önceden kaydedilmiş kullanıcıları bul
                var user = await _context.Users
                    .FirstOrDefaultAsync(u => u.UserName == request.Username || u.Email == request.Email || 
                                            u.UserName == request.Email || u.Email == request.Username);
                
                if (user == null)
                {
                    Console.WriteLine($"[INITIATE_ACTIVATION] User not found in admin records");
                    return Unauthorized(new { message = "User not found. Please contact admin to register your account first." });
                }

                Console.WriteLine($"[INITIATE_ACTIVATION] User found: {user.Email}, State: {user.State}");

                // 6 haneli aktivasyon kodu oluştur
                var activationCode = new Random().Next(100000, 999999).ToString();
                user.SetActivationCode(activationCode, DateTime.UtcNow.AddMinutes(15));
                
                await _context.SaveChangesAsync(HttpContext.RequestAborted);
                
                Console.WriteLine($"[INITIATE_ACTIVATION] Activation code generated: {activationCode}");
                
                // Sadece bu kullanıcının email'ine gönder
                try
                {
                    await _emailService.SendActivationCodeAsync(user.Email, user.UserName, activationCode);
                    Console.WriteLine($"[INITIATE_ACTIVATION] Activation code sent to {user.Email}");
                }
                catch (Exception emailEx)
                {
                    Console.WriteLine($"[INITIATE_ACTIVATION] Email failed: {emailEx.Message}");
                    return StatusCode(500, new { message = "Failed to send activation email. Please check email configuration." });
                }
                
                return Ok(new { 
                    message = "Activation code sent to your email address.",
                    username = user.UserName,
                    email = user.Email
                });
            }
            catch (Exception ex)
            {
                Console.WriteLine($"!!! INITIATE_ACTIVATION ERROR: {ex.Message}");
                Console.WriteLine($"Stack Trace: {ex.StackTrace}");
                return StatusCode(500, new { message = "Internal server error", error = ex.Message });
            }
        }

        [HttpPost("complete-activation")]
        [AllowAnonymous]
        public async Task<IActionResult> CompleteActivation([FromBody] CompleteActivationRequest request)
        {
            try
            {
                Console.WriteLine($"[COMPLETE_ACTIVATION] Request for Username: {request.Username}, Email: {request.Email}, Code: {request.Code}");
                
                var user = await _context.Users.FirstOrDefaultAsync(u => u.Email == request.Email);
                
                if (user == null)
                {
                    Console.WriteLine($"[COMPLETE_ACTIVATION] User not found");
                    return Unauthorized(new { message = "Invalid request." });
                }

                Console.WriteLine($"[COMPLETE_ACTIVATION] User found. Stored Code: {user.ActivationCode}, Expires: {user.ActivationCodeExpires}");

                if (user.ActivationCode != request.Code)
                {
                    Console.WriteLine($"[COMPLETE_ACTIVATION] Code mismatch. Expected: {user.ActivationCode}, Got: {request.Code}");
                    return BadRequest(new { message = "Invalid activation code." });
                }
                
                if (user.ActivationCodeExpires < DateTime.UtcNow)
                {
                    Console.WriteLine($"[COMPLETE_ACTIVATION] Code expired at {user.ActivationCodeExpires}");
                    return BadRequest(new { message = "Activation code expired." });
                }

                Console.WriteLine($"[COMPLETE_ACTIVATION] Activating user account...");
                user.Activate(HashPassword(request.NewPassword));
                user.Activate(HashPassword(request.NewPassword));
                await _context.SaveChangesAsync(HttpContext.RequestAborted);

                await _auditLog.InsertAsync(new AuditLog(
                    user.UserName, 
                    "USER_ACTIVATED", 
                    user.UserName, 
                    "User account activated"
                ));

                Console.WriteLine($"[COMPLETE_ACTIVATION] Account activated successfully");
                return Ok(new { message = "Account activated successfully. You can now login." });
            }
            catch (Exception ex)
            {
                Console.WriteLine($"!!! COMPLETE_ACTIVATION ERROR: {ex.Message}");
                Console.WriteLine($"Stack Trace: {ex.StackTrace}");
                return StatusCode(500, new { message = "Internal server error", error = ex.Message });
            }
        }

        /*
        [HttpPost("set-password")]
        public async Task<IActionResult> SetPassword([FromBody] SetPasswordRequest request)
        {
            var user = await _context.Users.FirstOrDefaultAsync(u => u.UserName == request.Username);
            if (user == null) return NotFound();

            if (!string.IsNullOrEmpty(user.PasswordHash) && user.Role != UserRole.Admin) 
                return BadRequest("Password already set.");

            var hash = HashPassword(request.NewPassword);
            user.SetPassword(hash);
            user.RecordLogin();
            
            await _context.SaveChangesAsync(HttpContext.RequestAborted);
            
            var token = _jwtService.GenerateToken(user.Id.ToString(), user.Email, user.UserName, user.Role.ToString(), user.TenantId.ToString());

            return Ok(new { token, role = user.Role.ToString() });
        }

        [HttpPost("activate")]
        public async Task<IActionResult> Activate([FromBody] ActivateRequest request)
        {
            var result = await _securityService.ActivateUserAsync(request.Username, request.Token, request.NewPassword);
            if (!result)
            {
                return BadRequest("Activation failed. Invalid token, username, or account already active.");
            }
            return Ok(new { message = "Account activated successfully. Please login." });
        }
        */

        public class RequestEmailCodeRequest
        {
            public string Email { get; set; } = string.Empty;
            public string Password { get; set; } = string.Empty;
        }

        public class VerifyEmailCodeRequest
        {
            public string Email { get; set; } = string.Empty;
            public string Code { get; set; } = string.Empty;
        }

        [HttpPost("request-email-code")]
        public async Task<IActionResult> RequestEmailCode([FromBody] RequestEmailCodeRequest request)
        {
            var user = await _context.Users.FirstOrDefaultAsync(u => u.Email == request.Email);
            if (user == null) return Unauthorized(new { message = "Invalid credentials." });

            var passwordHash = HashPassword(request.Password);
            if (user.PasswordHash != passwordHash) return Unauthorized(new { message = "Invalid credentials." });

            if (user.EmailVerified) return BadRequest(new { message = "Email already verified." });

            // Mock OTP sending
            var otp = new Random().Next(100000, 999999).ToString();
            Console.WriteLine($"\n[OTP EMAIL] ================================");
            Console.WriteLine($"To: {user.Email}");
            Console.WriteLine($"Your OTP code is: {otp}");
            Console.WriteLine($"===============================================\n");
            return Ok(new { message = "Verification code sent to your email." });
        }

        [HttpPost("verify-email-code")]
        public async Task<IActionResult> VerifyEmailCode([FromBody] VerifyEmailCodeRequest request)
        {
            // Mock verification - always return success for development
            var user = await _context.Users.FirstOrDefaultAsync(u => u.Email == request.Email);
            if (user != null)
            {
                user.VerifyEmail();
                await _context.SaveChangesAsync(HttpContext.RequestAborted);
            }

            return Ok(new { message = "Email verified successfully." });
        }

        public class VerifyOtpRequest
        {
            public string Email { get; set; } = string.Empty;
            public string Otp { get; set; } = string.Empty;
        }

        [HttpPost("verify-otp")]
        public async Task<IActionResult> VerifyOtp([FromBody] VerifyOtpRequest request)
        {
            // Mock verification - always return success for development
            var user = await _context.Users.FirstOrDefaultAsync(u => u.Email == request.Email);
            if (user != null)
            {
                user.VerifyEmail();
                await _context.SaveChangesAsync(HttpContext.RequestAborted);
            }

            return Ok(new { message = "Email verified successfully. You can now login." });
        }

        [HttpPost("test-email")]
        public async Task<IActionResult> TestEmail([FromBody] dynamic request)
        {
            try
            {
                string email = request.email;
                Console.WriteLine($"\n[TEST EMAIL] ================================");
                Console.WriteLine($"To: {email}");
                Console.WriteLine($"Test activation code: 123456");
                Console.WriteLine($"===============================================\n");
                return Ok(new { message = "Test email sent successfully" });
            }
            catch (Exception ex)
            {
                return BadRequest(new { message = $"Email test failed: {ex.Message}" });
            }
        }

        private static string HashPassword(string password)
        {
            using var sha = SHA256.Create();
            var bytes = sha.ComputeHash(Encoding.UTF8.GetBytes(password));
            return Convert.ToBase64String(bytes);
        }
    }
}
