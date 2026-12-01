using System.Text.Json;
using System.Text.Json.Nodes;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

using IoTendra.Domain.Common;
using System.ComponentModel.DataAnnotations;

namespace IoTendra.Domain.Entities
{
    public enum UserRole
    {
        SystemAdmin,
        TenantAdmin,
        Manager,
        Operator,
        Viewer,
        Child
    }

    public enum UserState
    {
        Pending_Activation,
        Active,
        Disabled
    }

    public class User : BaseEntity
    {
        public Guid? SubAccountId { get; private set; }
        public virtual SubAccount? SubAccount { get; private set; }

        [Required]
        [MaxLength(100)]
        public string UserName { get; set; }

        [Required]
        [MaxLength(200)]
        public string Email { get; set; }

        public string? PasswordHash { get; set; }
        public string? ProfilePictureUrl { get; set; }
        public string? PhoneNumber { get; set; }
        public string? Preferences { get; set; } // JSON string for settings
        public bool EmailVerified { get; set; } = false;

        public Guid RoleId { get; private set; }
        public virtual Role UserRole { get; private set; } = null!;

        // Legacy role enum - will be deprecated
        public UserRole LegacyRole { get; private set; }
        public UserState State { get; private set; } = UserState.Active; 
        
        public string? ActivationTokenHash { get; private set; }
        public string? ActivationCode { get; private set; } // Short 6-digit code
        public DateTime? ActivationCodeExpires { get; private set; }
        public bool UsernameLoginEnabled { get; private set; } = false;

        public DateTime? LastLoginAt { get; private set; }
        public Guid? CreatedBy { get; private set; }
        
        // Lockout
        public int AccessFailedCount { get; private set; } = 0;
        public DateTime? LockoutEnd { get; private set; }

        // EF Constructor
        private User() 
        {
            UserName = string.Empty;
            Email = string.Empty;
        }

        public User(string userName, string email, Guid roleId)
        {
            Id = Guid.NewGuid();
            UserName = userName;
            Email = email;
            RoleId = roleId;
            LegacyRole = Entities.UserRole.Viewer;
            State = UserState.Pending_Activation;
            UsernameLoginEnabled = true;
            PasswordHash = null;
        }
        
        public User(string userName, string email, Guid roleId, Guid createdBy) : this(userName, email, roleId)
        {
            CreatedBy = createdBy;
        }

        // Methods
        public void SetActivationToken(string tokenHash)
        {
            ActivationTokenHash = tokenHash;
            State = UserState.Pending_Activation;
            UsernameLoginEnabled = true;
        }

        public void SetActivationCode(string code, DateTime expires)
        {
            ActivationCode = code;
            ActivationCodeExpires = expires;
        }

        public void Activate(string passwordHash)
        {
            PasswordHash = passwordHash;
            State = UserState.Active;
            UsernameLoginEnabled = false; // Disable username login forever
            ActivationTokenHash = null;
            ActivationCode = null;
            ActivationCodeExpires = null;
        }

        public void SetPassword(string passwordHash)
        {
            PasswordHash = passwordHash;
            State = UserState.Active;
        }

        public void ChangePassword(string newPasswordHash)
        {
            PasswordHash = newPasswordHash;
        }

        public void UpdateProfile(string userName, string? profilePictureUrl, string? phoneNumber)
        {
            if (!string.IsNullOrEmpty(userName)) UserName = userName;
            if (profilePictureUrl != null) ProfilePictureUrl = profilePictureUrl;
            if (phoneNumber != null) PhoneNumber = phoneNumber;
        }

        public void UpdatePreferences(string preferences)
        {
            Preferences = preferences;
        }

        // Room access lives in the preferences JSON. Only an admin may change it.
        private const string RoomsKey = "allowedRoomIds";

        public Guid[] GetAllowedRoomIds() =>
            ParseObject(Preferences)[RoomsKey] is JsonArray ids
                ? ids.Select(i => Guid.TryParse(i?.ToString(), out var g) ? g : Guid.Empty).Where(g => g != Guid.Empty).ToArray()
                : Array.Empty<Guid>();

        public void SetAllowedRoomIds(string[] roomIds)
        {
            var prefs = ParseObject(Preferences);
            prefs[RoomsKey] = new JsonArray(roomIds.Select(i => (JsonNode?)JsonValue.Create(i)).ToArray());
            Preferences = prefs.ToJsonString();
        }

        /// <summary>For the user's own saves: takes everything sent except room access, which stays as stored.</summary>
        public void UpdateOwnPreferences(string preferences)
        {
            var next = ParseObject(preferences);
            next.Remove(RoomsKey);
            if (ParseObject(Preferences)[RoomsKey] is JsonNode rooms) next[RoomsKey] = rooms.DeepClone();
            Preferences = next.ToJsonString();
        }

        private static JsonObject ParseObject(string? json)
        {
            try { return JsonNode.Parse(json ?? "{}") as JsonObject ?? new JsonObject(); }
            catch (JsonException) { return new JsonObject(); }
        }

        public void UpdateRole(Guid newRoleId)
        {
            RoleId = newRoleId;
        }

        public void ToggleStatus(bool isActive)
        {
            State = isActive ? UserState.Active : UserState.Disabled;
        }

        public void RecordLogin()
        {
            LastLoginAt = DateTime.UtcNow;
        }
        
        public void VerifyEmail()
        {
            EmailVerified = true;
        }
        
        public void AssignSubAccount(Guid subAccountId)
        {
            SubAccountId = subAccountId;
        }

        public void RecordFailedLogin()
        {
            AccessFailedCount++;
            if (AccessFailedCount >= 5)
            {
                LockoutEnd = DateTime.UtcNow.AddMinutes(15);
                AccessFailedCount = 0; // Reset count or keep it? Usually reset after lockout expires, but here we just set lockout.
            }
        }

        public void ResetFailedAccessCount()
        {
            AccessFailedCount = 0;
            LockoutEnd = null;
        }

        public bool IsLockedOut()
        {
            return LockoutEnd.HasValue && LockoutEnd.Value > DateTime.UtcNow;
        }
    }
}
