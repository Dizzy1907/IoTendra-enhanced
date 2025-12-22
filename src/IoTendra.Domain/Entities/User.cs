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
        Admin,
        User
    }

    public class User : BaseEntity
    {
        [Required]
        [MaxLength(100)]
        public string UserName { get; private set; }

        [Required]
        [MaxLength(200)]
        public string Email { get; private set; }

        public string? PasswordHash { get; private set; }
        public string? ProfilePictureUrl { get; private set; }
        public string? Preferences { get; private set; } // JSON string for settings like DarkMode, VoiceControl, etc.

        public UserRole Role { get; private set; } = UserRole.User;
        public bool FirstLoginCompleted { get; private set; } = false;
        public bool IsActive { get; private set; } = true;
        public DateTime? LastLoginAt { get; private set; }

        // EF için parametresiz ctor
        private User() { }

        public User(string userName, string email, UserRole role = UserRole.User)
        {
            UserName = userName;
            Email = email;
            Role = role;
            FirstLoginCompleted = false; // Şifre yok, ilk giriş gerekli
            PasswordHash = null;
        }

        public void SetPassword(string passwordHash)
        {
            PasswordHash = passwordHash;
            FirstLoginCompleted = true;
        }

        public void ChangePassword(string newPasswordHash)
        {
            PasswordHash = newPasswordHash;
        }

        public void UpdateProfile(string userName, string? profilePictureUrl)
        {
            if (!string.IsNullOrEmpty(userName)) UserName = userName;
            if (profilePictureUrl != null) ProfilePictureUrl = profilePictureUrl;
        }

        public void UpdatePreferences(string preferences)
        {
            Preferences = preferences;
        }

        public void UpdateRole(UserRole newRole)
        {
            Role = newRole;
        }

        public void ToggleStatus(bool isActive)
        {
            IsActive = isActive;
        }

        public void RecordLogin()
        {
            LastLoginAt = DateTime.UtcNow;
        }
    }
}
