namespace IoTendra.Domain.Entities
{
    public class SecurityEmail
    {
        public Guid Id { get; set; }
        public string Email { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; }
        public bool IsActive { get; set; } = true;

        public SecurityEmail() { }

        public SecurityEmail(string email, string description = "")
        {
            Id = Guid.NewGuid();
            Email = email;
            Description = description;
            CreatedAt = DateTime.UtcNow;
            IsActive = true;
        }
    }
}