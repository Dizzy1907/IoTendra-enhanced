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
                new { type = SceneTemplateType.GoodMorning, allowedSensors = new[] { "Curtain" }, description = "Opens all curtains at 8:00 AM in Kitchen, Parent Bedroom, and Kids Room" },
                new { type = SceneTemplateType.CinemaMode, allowedSensors = new[] { "Light", "Curtain" }, description = "Closes all curtains and lights in Kids Room for movie time" },
                new { type = SceneTemplateType.Away, allowedSensors = new[] { "Light", "Window", "Door", "Curtain" }, description = "Closes all lights, windows, doors, and curtains for home security" },
                new { type = SceneTemplateType.Relax, allowedSensors = new[] { "Light", "Window", "Door", "Curtain" }, description = "Parent Bedroom: Opens left window, dims ceiling lights, turns on night light, closes door, opens curtain" },
                new { type = SceneTemplateType.Custom, allowedSensors = new[] { "Any" }, description = "Custom configuration" }
            };
            
            return await Task.FromResult(templates);
        }
    }
}
