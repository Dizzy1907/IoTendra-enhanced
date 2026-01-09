import { Component, OnInit, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RoleService, Role, Room, Device, UpdateRoleRequest } from '../services/role.service';

@Component({
  selector: 'app-role-management',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './role-management.component.html',
  styleUrls: ['./role-management.component.css']
})
export class RoleManagementComponent implements OnInit {
  @Input() embedded: boolean = false;
  roles: Role[] = [];
  selectedRole: Role | null = null;
  availableRooms: Room[] = [];
  availableDevices: Device[] = [];

  // Create role properties
  creatingRole: boolean = false;
  selectedBaseRoleId: string = '';
  baseRolePermissions: any = {
    canManageUsers: false,
    canManageRoles: false,
    canManageDevices: false,
    canManageRooms: false,
    canViewReports: false,
    canManageSystem: false
  };

  createForm: any = {
    name: '',
    description: '',
    permissions: {
      canManageUsers: false,
      canManageRoles: false,
      canManageDevices: false,
      canManageRooms: false,
      canViewReports: false,
      canManageSystem: false
    },
    allowedRooms: [],
    allowedDevices: []
  };

  editForm: UpdateRoleRequest = {
    name: '',
    description: '',
    isActive: true,
    permissions: {
      canManageUsers: false,
      canManageRoles: false,
      canManageDevices: false,
      canManageRooms: false,
      canViewReports: false,
      canManageSystem: false
    },
    allowedRooms: [],
    allowedDevices: []
  };

  constructor(private roleService: RoleService) { }

  ngOnInit() {
    this.loadRoles();
    this.loadRooms();
    this.loadDevices();
  }

  loadRoles() {
    this.roleService.getRoles().subscribe({
      next: (roles) => {
        this.roles = roles;
      },
      error: (err) => console.error('Failed to load roles', err)
    });
  }

  loadRooms() {
    this.roleService.getAvailableRooms().subscribe({
      next: (rooms) => this.availableRooms = rooms,
      error: (err) => console.error('Failed to load rooms', err)
    });
  }

  loadDevices() {
    this.roleService.getAvailableDevices().subscribe({
      next: (devices) => {
        // Only show sensors (devices that send messages/read data)
        this.availableDevices = devices.filter(device => device.type === 'Sensor');
      },
      error: (err) => console.error('Failed to load devices', err)
    });
  }

  onRoleClick(role: Role) {
    this.selectRole(role);
  }

  selectRole(role: Role) {
    // Prevent editing system roles (Admin, HomeOwner, Adult, Child)
    if (role.isSystemRole) {
      alert(`The ${role.name} role has hardcoded permissions that cannot be modified.`);
      return;
    }

    this.selectedRole = role;
    this.roleService.getRoleById(role.id).subscribe({
      next: (roleDetails) => {
        this.editForm = {
          name: roleDetails.name,
          description: roleDetails.description,
          isActive: roleDetails.isActive,
          permissions: roleDetails.permissions || {
            canManageUsers: false,
            canManageRoles: false,
            canManageDevices: false,
            canManageRooms: false,
            canViewReports: false,
            canManageSystem: false
          },
          allowedRooms: roleDetails.allowedRooms || [],
          allowedDevices: roleDetails.allowedDevices || []
        };
      },
      error: (err) => {
        console.error('Failed to load role details', err);
        // Still show editor with basic info
        this.editForm = {
          name: role.name,
          description: role.description,
          isActive: role.isActive,
          permissions: {
            canManageUsers: false,
            canManageRoles: false,
            canManageDevices: false,
            canManageRooms: false,
            canViewReports: false,
            canManageSystem: false
          },
          allowedRooms: [],
          allowedDevices: []
        };
      }
    });
  }

  closeEditor() {
    this.selectedRole = null;
  }

  toggleRoomAccess(roomId: string) {
    const index = this.editForm.allowedRooms.indexOf(roomId);
    if (index > -1) {
      this.editForm.allowedRooms.splice(index, 1);
    } else {
      this.editForm.allowedRooms.push(roomId);
    }
  }

  toggleDeviceAccess(deviceId: string) {
    const index = this.editForm.allowedDevices.indexOf(deviceId);
    if (index > -1) {
      this.editForm.allowedDevices.splice(index, 1);
    } else {
      this.editForm.allowedDevices.push(deviceId);
    }
  }

  getDeviceIcon(type: string): string {
    // Since we're only showing sensors, use sensor-specific icons
    return '📡'; // Sensor icon
  }

  saveRole() {
    if (!this.selectedRole) return;

    // Prevent saving system roles
    if (this.selectedRole.isSystemRole) {
      alert('System roles cannot be modified.');
      return;
    }

    this.roleService.updateRole(this.selectedRole.id, this.editForm).subscribe({
      next: () => {
        this.closeEditor();
        this.loadRoles();
      },
      error: (err) => console.error('Failed to update role', err)
    });
  }

  deleteRole(role: Role) {
    // Prevent deletion of system roles (Admin, HomeOwner, Adult, Child)
    if (role.isSystemRole) {
      alert(`The ${role.name} role is a system role and cannot be deleted.`);
      return;
    }

    // Prevent deletion of roles with users
    if ((role.userCount || 0) > 0) {
      alert(`Cannot delete role "${role.name}". ${role.userCount} user(s) are assigned to this role.`);
      return;
    }

    if (!confirm(`Are you sure you want to delete the "${role.name}" role? This action cannot be undone.`)) {
      return;
    }

    this.roleService.deleteRole(role.id).subscribe({
      next: () => {
        console.log(`Role "${role.name}" deleted successfully`);
        this.closeEditor();
        this.loadRoles();
      },
      error: (err) => {
        console.error('Failed to delete role', err);
        alert(`Failed to delete role: ${err.error?.message || 'Unknown error'}`);
      }
    });
  }

  startCreateRole() {
    this.creatingRole = true;
    this.selectedBaseRoleId = '';
    this.createForm = {
      name: '',
      description: '',
      permissions: {
        canManageUsers: false,
        canManageRoles: false,
        canManageDevices: false,
        canManageRooms: false,
        canViewReports: false,
        canManageSystem: false
      },
      allowedRooms: [],
      allowedDevices: []
    };
  }

  onBaseRoleChange() {
    const baseRole = this.roles.find(r => r.id === this.selectedBaseRoleId);
    if (!baseRole) return;

    // Load base role details to get permissions for display
    this.roleService.getRoleById(baseRole.id).subscribe({
      next: (roleDetails) => {
        // Copy permissions from base role for display only
        this.baseRolePermissions = { ...roleDetails.permissions };
        this.createForm.permissions = { ...roleDetails.permissions };
      },
      error: (err) => console.error('Failed to load base role details', err)
    });
  }

  cancelCreateRole() {
    this.creatingRole = false;
    this.selectedBaseRoleId = '';
  }

  createNewRole() {
    if (!this.createForm.name || !this.selectedBaseRoleId) {
      alert('Please enter a role name and select a base role.');
      return;
    }

    // Call backend to create role
    this.roleService.createRole(this.createForm).subscribe({
      next: () => {
        console.log(`Role "${this.createForm.name}" created successfully`);
        this.cancelCreateRole();
        this.loadRoles();
      },
      error: (err) => {
        console.error('Failed to create role', err);
        alert(`Failed to create role: ${err.error?.message || 'Unknown error'}`);
      }
    });
  }
}
