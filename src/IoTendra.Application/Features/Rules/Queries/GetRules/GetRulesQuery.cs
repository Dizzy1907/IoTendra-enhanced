using MediatR;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.DTOs;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;

namespace IoTendra.Application.Features.Rules.Queries.GetRules
{
    public class GetRulesQuery : IRequest<List<AutomationRuleDto>>
    {
        public int Page { get; set; } = 1;
        public int PageSize { get; set; } = 50;

        public GetRulesQuery(int page = 1, int pageSize = 50)
        {
            Page = page;
            PageSize = pageSize;
        }
    }

    public class GetRulesQueryHandler : IRequestHandler<GetRulesQuery, List<AutomationRuleDto>>
    {
        private readonly IApplicationDbContext _context;

        public GetRulesQueryHandler(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<List<AutomationRuleDto>> Handle(GetRulesQuery request, CancellationToken cancellationToken)
        {
            var skip = (request.Page - 1) * request.PageSize;
            
            var rules = await _context.AutomationRules
                .Skip(skip)
                .Take(request.PageSize)
                .ToListAsync(cancellationToken);
            
            return rules.Select(r => new AutomationRuleDto
            {
                Id = r.Id,
                Name = r.Name,
                TriggerDevice = r.TriggerDevice,
                Condition = r.Condition,
                ActionDevice = r.ActionDevice,
                Action = r.Action,
                ActionParameters = r.ActionParameters,
                CooldownSeconds = r.CooldownSeconds,
                IsActive = r.IsActive,
            }).ToList();
        }
    }
}
