namespace IoTendra.Application.DTOs
{
    /// <summary>
    /// Request DTO for toggling a smart scene's enabled state
    /// </summary>
    public class ToggleSmartSceneRequestDto
    {
        public bool IsEnabled { get; set; }
    }
}
