using MediatR;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;

namespace IoTendra.Application.Features.SmartScenes.Queries.GetRooms
{
    public class GetRoomsQuery : IRequest<List<string>>
    {
    }

    public class GetRoomsQueryHandler : IRequestHandler<GetRoomsQuery, List<string>>
    {
        private readonly IApplicationDbContext _context;

        public GetRoomsQueryHandler(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<List<string>> Handle(GetRoomsQuery request, CancellationToken cancellationToken)
        {
            var rooms = await _context.Devices
                .Where(d => !string.IsNullOrEmpty(d.Room))
                .Select(d => d.Room)
                .Distinct()
                .ToListAsync(cancellationToken);
                
            return rooms;
        }
    }
}
