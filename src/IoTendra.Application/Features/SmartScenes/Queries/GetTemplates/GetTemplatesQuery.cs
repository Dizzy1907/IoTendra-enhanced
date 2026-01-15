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
                new { type = SceneTemplateType.GoodMorning, allowedSensors = new[] { "Curtain" }, description = "Opens curtains in the morning." },
                new { type = SceneTemplateType.CinemaMode, allowedSensors = new[] { "Light" }, description = "Dims lights for movies." },
                new { type = SceneTemplateType.Away, allowedSensors = new[] { "Motion", "WaterLeak" }, description = "Monitors for activity and leaks." },
                new { type = SceneTemplateType.Relax, allowedSensors = new[] { "Temperature" }, description = "Sets comfortable temperature." },
                new { type = SceneTemplateType.Safety, allowedSensors = new[] { "Smoke", "CO2" }, description = "Monitors smoke and CO2 levels." },
                new { type = SceneTemplateType.Custom, allowedSensors = new[] { "Any" }, description = "Custom configuration." }
            };
            
            return await Task.FromResult(templates);
        }
    }
}
