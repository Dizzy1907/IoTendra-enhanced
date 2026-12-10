using MediatR;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.DTOs;
using IoTendra.Domain.Entities;
using System;
using System.Threading;
using System.Threading.Tasks;
using IoTendra.Application.Interfaces;

namespace IoTendra.Application.Features.Rules.Commands.CreateRule
{
    public class CreateRuleCommand : IRequest<Guid>
    {
        public CreateRuleCommandDto RuleData { get; set; }

        public CreateRuleCommand(CreateRuleCommandDto ruleData)
        {
            RuleData = ruleData;
        }
    }

    public class CreateRuleCommandHandler : IRequestHandler<CreateRuleCommand, Guid>
    {
        private readonly IApplicationDbContext _context;
        private readonly IPermissionService _permissionService;
        private readonly IAuditLogRepository _auditLog;
        private readonly ICurrentUserService _currentUserService;

        public CreateRuleCommandHandler(
            IApplicationDbContext context, 
            IPermissionService permissionService,
            IAuditLogRepository auditLog,
            ICurrentUserService currentUserService)
        {
            _context = context;
            _permissionService = permissionService;
            _auditLog = auditLog;
            _currentUserService = currentUserService;
        }

        public async Task<Guid> Handle(CreateRuleCommand request, CancellationToken cancellationToken)
        {
            var data = request.RuleData;
            var userId = _currentUserService.UserId;
            var userName = _currentUserService.UserName;

            // 1. Validate trigger device access
            if (!string.IsNullOrEmpty(data.TriggerDevice) && data.TriggerDevice != "System")
            {
                var triggerDevice = await _context.Devices
                    .FirstOrDefaultAsync(d => d.Name == data.TriggerDevice, cancellationToken);
                
                if (triggerDevice != null)
                {
                    var canAccessTrigger = await _permissionService.CanAccessDeviceAsync(userId, triggerDevice.Id);
                    if (!canAccessTrigger)
                    {
                        throw new UnauthorizedAccessException($"You do not have access to trigger device '{data.TriggerDevice}'");
                    }
                }
            }

            RuleCondition.Ensure(data.Condition);
            await ActionDeviceCheck.EnsureAsync(_context, data.ActionDevice, cancellationToken);

            // 2. Validate action device access
            var actionDevice = await _context.Devices
                .FirstOrDefaultAsync(d => d.Name == data.ActionDevice, cancellationToken);
            
            if (actionDevice != null)
            {
                var canAccessAction = await _permissionService.CanAccessDeviceAsync(userId, actionDevice.Id);
                if (!canAccessAction)
                {
                    throw new UnauthorizedAccessException($"You do not have access to action device '{data.ActionDevice}'");
                }
            }

            // 3. Create Rule
            var rule = new AutomationRule(
                data.Name, 
                data.TriggerDevice ?? "System", 
                data.Condition, 
                data.ActionDevice, 
                data.Action
            );
            
            if (!string.IsNullOrEmpty(data.ActionParameters) || data.CooldownSeconds > 0)
            {
                rule.Update(
                    data.Name,
                    data.TriggerDevice ?? "System",
                    data.Condition,
                    data.ActionDevice,
                    data.Action,
                    data.ActionParameters ?? "{}",
                    data.CooldownSeconds
                );
            }

            _context.AutomationRules.Add(rule);
            await _context.SaveChangesAsync(cancellationToken);
            
            // 4. Audit Log
            await _auditLog.InsertAsync(new AuditLog(
                userName, 
                "RULE_CREATED", 
                null, 
                $"Created rule '{rule.Name}'"
            ));

            return rule.Id;
        }
    }
}
