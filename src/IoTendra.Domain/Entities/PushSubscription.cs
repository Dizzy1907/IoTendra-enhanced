using IoTendra.Domain.Common;

namespace IoTendra.Domain.Entities
{
    public class PushSubscription : BaseEntity
    {
        public Guid UserId { get; private set; }
        public virtual User User { get; private set; } = null!;

        public string Endpoint { get; private set; } = string.Empty;
        public string P256dh { get; private set; } = string.Empty;  // Public key
        public string Auth { get; private set; } = string.Empty;     // Auth secret

        public DateTime CreatedAt { get; private set; } = DateTime.UtcNow;
        public DateTime? LastUsedAt { get; private set; }

        private PushSubscription() { }

        public PushSubscription(Guid userId, string endpoint, string p256dh, string auth)
        {
            Id = Guid.NewGuid();
            UserId = userId;
            Endpoint = endpoint;
            P256dh = p256dh;
            Auth = auth;
            CreatedAt = DateTime.UtcNow;
        }

        public void MarkAsUsed()
        {
            LastUsedAt = DateTime.UtcNow;
        }
    }
}
