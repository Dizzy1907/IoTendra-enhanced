using MediatR;
using IoTendra.Application.Common.Interfaces;
using Microsoft.EntityFrameworkCore;
using System.Text.Json;

namespace IoTendra.Application.Features.Users.Queries.GetUserById
{
    public record GetUserByIdQuery(Guid UserId) : IRequest<UserDetailDto?>;

    public record UserDetailDto(
        Guid Id,
        string UserName,
        string Email,
        Guid RoleId,
        string? Preferences,
        string[]? AllowedRoomIds
    );

    public class GetUserByIdQueryHandler : IRequestHandler<GetUserByIdQuery, UserDetailDto?>
    {
        private readonly IApplicationDbContext _context;

        public GetUserByIdQueryHandler(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<UserDetailDto?> Handle(GetUserByIdQuery request, CancellationToken cancellationToken)
        {
            var user = await _context.Users
                .FirstOrDefaultAsync(u => u.Id == request.UserId, cancellationToken);

            if (user == null)
                return null;

            // Parse allowed room IDs from preferences
            string[]? allowedRoomIds = null;
            if (!string.IsNullOrEmpty(user.Preferences))
            {
                try
                {
                    var prefs = JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(user.Preferences);
                    if (prefs != null && prefs.ContainsKey("allowedRoomIds"))
                    {
                        allowedRoomIds = prefs["allowedRoomIds"]
                            .EnumerateArray()
                            .Select(e => e.GetString() ?? string.Empty)
                            .Where(s => !string.IsNullOrEmpty(s))
                            .ToArray();
                    }
                }
                catch { }
            }

            return new UserDetailDto(
                user.Id,
                user.UserName,
                user.Email,
                user.RoleId,
                user.Preferences,
                allowedRoomIds
            );
        }
    }
}
