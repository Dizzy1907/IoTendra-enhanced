using IoTendra.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using System.Security.Claims;

namespace IoTendra.Api.Controllers
{
    [Authorize]
    [ApiController]
    [Route("api/[controller]")]
    public class PushSubscriptionController : ControllerBase
    {
        private readonly IApplicationDbContext _context;
        private readonly IConfiguration _configuration;

        public PushSubscriptionController(IApplicationDbContext context, IConfiguration configuration)
        {
            _context = context;
            _configuration = configuration;
        }

        [HttpGet("vapid-public-key")]
        public IActionResult GetVapidPublicKey()
        {
            var publicKey = _configuration["WebPush:PublicKey"];
            if (string.IsNullOrEmpty(publicKey))
            {
                return NotFound(new { message = "Web Push not configured" });
            }
            return Ok(new { publicKey });
        }

        [HttpPost("subscribe")]
        public async Task<IActionResult> Subscribe([FromBody] PushSubscriptionDto dto)
        {
            var userId = GetUserId();
            if (userId == null)
            {
                return Unauthorized();
            }

            if (!PushEndpoint.IsAllowed(dto.Endpoint) || string.IsNullOrEmpty(dto.Keys?.P256dh) || string.IsNullOrEmpty(dto.Keys?.Auth))
                return BadRequest(new { message = "Not a browser push subscription." });

            // Check if subscription already exists
            var existingSubscription = await _context.PushSubscriptions
                .FirstOrDefaultAsync(p => p.Endpoint == dto.Endpoint);

            if (existingSubscription != null)
            {
                // Update existing subscription if it belongs to a different user
                if (existingSubscription.UserId != userId.Value)
                {
                    _context.PushSubscriptions.Remove(existingSubscription);
                    var newSubscription = new PushSubscription(userId.Value, dto.Endpoint, dto.Keys.P256dh, dto.Keys.Auth);
                    _context.PushSubscriptions.Add(newSubscription);
                }
                // Otherwise, just mark as used
                else
                {
                    existingSubscription.MarkAsUsed();
                    _context.MarkAsModified(existingSubscription);
                }
            }
            else
            {
                var subscription = new PushSubscription(userId.Value, dto.Endpoint, dto.Keys.P256dh, dto.Keys.Auth);
                _context.PushSubscriptions.Add(subscription);
            }

            await _context.SaveChangesAsync(default);
            return Ok(new { message = "Subscription saved" });
        }

        [HttpPost("unsubscribe")]
        public async Task<IActionResult> Unsubscribe([FromBody] UnsubscribeDto dto)
        {
            var userId = GetUserId();
            if (userId == null)
            {
                return Unauthorized();
            }

            var subscription = await _context.PushSubscriptions
                .FirstOrDefaultAsync(p => p.Endpoint == dto.Endpoint && p.UserId == userId.Value);

            if (subscription != null)
            {
                _context.PushSubscriptions.Remove(subscription);
                await _context.SaveChangesAsync(default);
            }

            return Ok(new { message = "Unsubscribed" });
        }

        [HttpGet("subscriptions")]
        public async Task<IActionResult> GetSubscriptions()
        {
            var userId = GetUserId();
            if (userId == null)
            {
                return Unauthorized();
            }

            var subscriptions = await _context.PushSubscriptions
                .Where(p => p.UserId == userId.Value)
                .Select(p => new
                {
                    p.Id,
                    p.Endpoint,
                    p.CreatedAt,
                    p.LastUsedAt
                })
                .ToListAsync();

            return Ok(subscriptions);
        }

        private Guid? GetUserId()
        {
            var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value
                ?? User.FindFirst("sub")?.Value;

            if (Guid.TryParse(userIdClaim, out var userId))
            {
                return userId;
            }
            return null;
        }
    }

    public class PushSubscriptionDto
    {
        public string Endpoint { get; set; } = string.Empty;
        public PushSubscriptionKeysDto Keys { get; set; } = new();
    }

    public class PushSubscriptionKeysDto
    {
        public string P256dh { get; set; } = string.Empty;
        public string Auth { get; set; } = string.Empty;
    }

    public class UnsubscribeDto
    {
        public string Endpoint { get; set; } = string.Empty;
    }
}
