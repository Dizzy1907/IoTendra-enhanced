using System.Text.Json.Serialization;

namespace IoTendra.Application.DTOs
{
    public class MarkReadRequestDto
    {
        [JsonPropertyName("notificationId")]
        public string NotificationId { get; set; } = string.Empty;
    }
}
