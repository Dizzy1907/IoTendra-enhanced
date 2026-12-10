using IoTendra.Domain.Entities;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace IoTendra.Application.Common.Interfaces
{
    public interface IRoleService
    {
        Task<List<Role>> GetAllRolesAsync();
        Task<Role?> GetRoleByIdAsync(Guid roleId);
        Task<Role> CreateRoleAsync(string name, RoleType type, string urlPrefix, string? description = null);
        Task<bool> DeleteRoleAsync(Guid roleId);
        Task<bool> UpdateRoleAsync(Guid roleId, string name, string? description, bool isActive, string[]? allowedRooms, string[]? allowedDevices, RoleType? type = null);
        Task<List<SubAccount>> GetAllRoomsAsync();
        Task<List<Device>> GetAllDevicesAsync();
    }

    public interface IPermissionService
    {
        Task<bool> CanAccessDeviceAsync(Guid userId, Guid deviceId);
        Task<List<Guid>> GetAccessibleRoomIdsAsync(Guid userId);
        Task<List<Guid>> GetAccessibleDeviceIdsAsync(Guid userId);
    }
}
