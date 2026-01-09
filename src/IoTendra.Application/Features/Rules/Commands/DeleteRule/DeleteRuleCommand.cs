using MediatR;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using System;
using System.Threading;
using System.Threading.Tasks;
using IoTendra.Application.Interfaces;

namespace IoTendra.Application.Features.Rules.Commands.DeleteRule
{
    public class DeleteRuleCommand : IRequest<bool>
    {
        public Guid Id { get; set; }

        public DeleteRuleCommand(Guid id)
        {
            Id = id;
        }
    }

    public class DeleteRuleCommandHandler : IRequestHandler<DeleteRuleCommand, bool>
    {
        private readonly IApplicationDbContext _context;
        private readonly IAuditLogRepository _auditLog;
        private readonly ICurrentUserService _currentUserService;

        public DeleteRuleCommandHandler(
            IApplicationDbContext context, 
            IAuditLogRepository auditLog,
            ICurrentUserService currentUserService)
        {
            _context = context;
            _auditLog = auditLog;
            _currentUserService = currentUserService;
        }

        public async Task<bool> Handle(DeleteRuleCommand request, CancellationToken cancellationToken)
        {
            var rule = await _context.AutomationRules.FindAsync(new object[] { request.Id }, cancellationToken);

            if (rule == null) return false;

            _context.AutomationRules.Remove(rule);
            await _context.SaveChangesAsync(cancellationToken);

            await _auditLog.InsertAsync(new AuditLog(
                _currentUserService.UserName, 
                "RULE_DELETED", 
                null, 
                $"Deleted rule '{rule.Name}'"
            ));

            return true;
        }
    }
}
