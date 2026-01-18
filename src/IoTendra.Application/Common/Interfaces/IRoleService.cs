using IoTendra.Domain.Entities;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace IoTendra.Application.Common.Interfaces
{
    public interface IAuthorizationService
    {
        Task<bool> HasPermissionAsync(Guid userId, string permission);
        Task<bool> CanAccessUrlAsync(Guid userId, string urlPath);
        Task<string> GetUserUrlPrefixAsync(Guid userId);
        Task<List<string>> GetUserPermissionsAsync(Guid userId);
        Task<Role?> GetUserRoleAsync(Guid userId);
        Task<bool> CanManageUserAsync(Guid managerId, Guid targetUserId);
        Task<bool> CanControlDeviceAsync(Guid userId, Guid deviceId);
        Task<List<Guid>> GetAccessibleSubAccountsAsync(Guid userId);
    }

    public interface IRoleService
    {
        Task<List<Role>> GetAllRolesAsync();
        Task<Role?> GetRoleByIdAsync(Guid roleId);
        Task<Role> CreateRoleAsync(string name, RoleType type, string urlPrefix, string? description = null);
        Task<bool> AssignPermissionToRoleAsync(Guid roleId, Guid permissionId);
        Task<bool> RemovePermissionFromRoleAsync(Guid roleId, Guid permissionId);
        Task<List<Permission>> GetRolePermissionsAsync(Guid roleId);
        Task<bool> DeleteRoleAsync(Guid roleId);
        Task<bool> UpdateRoleAsync(Guid roleId, string name, string? description, bool isActive, string[]? allowedRooms, string[]? allowedDevices);
        Task InitializeSystemRolesAsync();
        Task<List<SubAccount>> GetAllRoomsAsync();
        Task<List<Device>> GetAllDevicesAsync();
    }

    public interface IPermissionService
    {
        Task<List<Permission>> GetAllPermissionsAsync();
        Task<Permission?> GetPermissionByNameAsync(string name);
        Task<Permission> CreatePermissionAsync(string name, PermissionCategory category, string? description = null);
        Task InitializeSystemPermissionsAsync();
        
        // New: Hardcoded permission checking methods
        Task<bool> HasPermissionAsync(Guid userId, string permissionName);
        Task<bool> CanAccessRoomAsync(Guid userId, Guid roomId);
        Task<bool> CanAccessDeviceAsync(Guid userId, Guid deviceId);
        Task<bool> CanAccessSceneAsync(Guid userId, Guid sceneId);
        Task<List<Guid>> GetAccessibleRoomIdsAsync(Guid userId);
        Task<List<Guid>> GetAccessibleDeviceIdsAsync(Guid userId);
        Task<RoleType?> GetUserRoleTypeAsync(Guid userId);
        Task<string[]> GetUserPermissionsAsync(Guid userId);
    }
}
