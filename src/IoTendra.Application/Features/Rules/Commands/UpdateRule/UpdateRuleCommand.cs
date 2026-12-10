using MediatR;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.DTOs;
using IoTendra.Domain.Entities;
using System;
using System.Threading;
using System.Threading.Tasks;
using IoTendra.Application.Interfaces;

namespace IoTendra.Application.Features.Rules.Commands.UpdateRule
{
    public class UpdateRuleCommand : IRequest<bool>
    {
        public Guid Id { get; set; }
        public UpdateRuleCommandDto RuleData { get; set; }

        public UpdateRuleCommand(Guid id, UpdateRuleCommandDto ruleData)
        {
            Id = id;
            RuleData = ruleData;
        }
    }

    public class UpdateRuleCommandHandler : IRequestHandler<UpdateRuleCommand, bool>
    {
        private readonly IApplicationDbContext _context;
        private readonly IAuditLogRepository _auditLog;
        private readonly ICurrentUserService _currentUserService;

        public UpdateRuleCommandHandler(
            IApplicationDbContext context, 
            IAuditLogRepository auditLog,
            ICurrentUserService currentUserService)
        {
            _context = context;
            _auditLog = auditLog;
            _currentUserService = currentUserService;
        }

        public async Task<bool> Handle(UpdateRuleCommand request, CancellationToken cancellationToken)
        {
            var rule = await _context.AutomationRules.FindAsync(new object[] { request.Id }, cancellationToken);

            if (rule == null) return false;

            var data = request.RuleData;
            // Only what the person changed is checked: the screen sends the whole rule back to switch it on or off, and older or
            // server-made rules ("Value < 0 OR Value > 100", "SpikePercent > 20") must still be switchable.
            if (data.Condition != rule.Condition) IoTendra.Application.Features.Rules.RuleCondition.Ensure(data.Condition);
            if (data.ActionDevice != rule.ActionDevice)
                await IoTendra.Application.Features.Rules.ActionDeviceCheck.EnsureAsync(_context, data.ActionDevice, cancellationToken);

            rule.Update(
                data.Name, 
                data.TriggerDevice ?? "System", 
                data.Condition, 
                data.ActionDevice, 
                data.Action,
                data.ActionParameters,
                data.CooldownSeconds
            );
            
            rule.Toggle(data.IsActive);

            await _context.SaveChangesAsync(cancellationToken);

            await _auditLog.InsertAsync(new AuditLog(
                _currentUserService.UserName, 
                "RULE_UPDATED", 
                null, 
                $"Updated rule '{rule.Name}'"
            ));

            return true;
        }
    }
}
