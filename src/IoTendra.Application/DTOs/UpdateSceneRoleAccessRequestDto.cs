using System;

namespace IoTendra.Application.DTOs
{
    /// <summary>
    /// Request DTO for updating a smart scene's role access permissions
    /// </summary>
    public class UpdateSceneRoleAccessRequestDto
    {
        public Guid[] AllowedRoleIds { get; set; } = Array.Empty<Guid>();
    }
}
