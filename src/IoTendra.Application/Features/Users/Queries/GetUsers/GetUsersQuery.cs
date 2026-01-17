using MediatR;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Application.Features.Users.Queries.GetUsers
{
    public record GetUsersQuery() : IRequest<List<UserDto>>;

    public record UserDto(
        Guid Id,
        string UserName,
        string Email,
        string Role,
        string Status,  // "Active", "Pending", "Disabled"
        bool IsActive,
        Guid RoleId
    );

    public class GetUsersQueryHandler : IRequestHandler<GetUsersQuery, List<UserDto>>
    {
        private readonly IApplicationDbContext _context;

        public GetUsersQueryHandler(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<List<UserDto>> Handle(GetUsersQuery request, CancellationToken cancellationToken)
        {
            var users = await _context.Users
                .Include(u => u.UserRole)
                .OrderBy(u => u.UserName)
                .Select(u => new UserDto(
                    u.Id,
                    u.UserName,
                    u.Email,
                    u.UserRole != null ? u.UserRole.Name : "Unknown",
                    u.State == UserState.Active ? "Active" :
                    u.State == UserState.Pending_Activation ? "Pending" : "Disabled",
                    u.State == UserState.Active,
                    u.RoleId
                ))
                .ToListAsync(cancellationToken);

            return users;
        }
    }
}
