using MediatR;
using IoTendra.Domain.Entities;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;

namespace IoTendra.Application.Features.SmartScenes.Queries.GetTemplates
{
    public class GetTemplatesQuery : IRequest<List<object>>
    {
    }

    public class GetTemplatesQueryHandler : IRequestHandler<GetTemplatesQuery, List<object>>
    {
        public async Task<List<object>> Handle(GetTemplatesQuery request, CancellationToken cancellationToken)
        {
            var templates = new List<object>
            {
                new { Type = SceneTemplateType.GoodMorning, AllowedSensors = new[] { "Curtain" }, Description = "Opens curtains in the morning." },
                new { Type = SceneTemplateType.CinemaMode, AllowedSensors = new[] { "Light" }, Description = "Dims lights for movies." },
                new { Type = SceneTemplateType.Away, AllowedSensors = new[] { "Motion", "WaterLeak" }, Description = "Monitors for activity and leaks." },
                new { Type = SceneTemplateType.Relax, AllowedSensors = new[] { "Temperature" }, Description = "Sets comfortable temperature." },
                new { Type = SceneTemplateType.Safety, AllowedSensors = new[] { "Smoke", "CO2" }, Description = "Monitors smoke and CO2 levels." },
                new { Type = SceneTemplateType.Custom, AllowedSensors = new[] { "Any" }, Description = "Custom configuration." }
            };
            
            return await Task.FromResult(templates);
        }
    }
}
