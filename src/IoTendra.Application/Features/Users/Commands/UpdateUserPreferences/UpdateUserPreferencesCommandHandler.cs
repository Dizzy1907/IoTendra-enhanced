using MediatR;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;
using System;
using System.Threading;
using System.Threading.Tasks;

namespace IoTendra.Application.Features.Users.Commands.UpdateUserPreferences
{
    public class UpdateUserPreferencesCommandHandler : IRequestHandler<UpdateUserPreferencesCommand, UpdateUserPreferencesResponse>
    {
        private readonly IApplicationDbContext _context;

        public UpdateUserPreferencesCommandHandler(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<UpdateUserPreferencesResponse> Handle(UpdateUserPreferencesCommand request, CancellationToken cancellationToken)
        {
            var user = await _context.Users
                .FirstOrDefaultAsync(u => u.Id == request.UserId, cancellationToken);

            if (user == null)
            {
                return new UpdateUserPreferencesResponse
                {
                    Success = false,
                    Message = "User not found"
                };
            }

            user.UpdatePreferences(request.Preferences);
            await _context.SaveChangesAsync(cancellationToken);

            return new UpdateUserPreferencesResponse
            {
                Success = true,
                Message = "Preferences updated successfully"
            };
        }
    }
}
