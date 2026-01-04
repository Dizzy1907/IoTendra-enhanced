import { Component, OnInit, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { RoleService, Role, Room, Device, UpdateRoleRequest } from '../services/role.service';

@Component({
  selector: 'app-role-management',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './role-management.component.html',
  styleUrls: ['./role-management.component.css']
})
export class RoleManagementComponent implements OnInit {
  @Input() embedded: boolean = false;
  roles: Role[] = [];
  selectedRole: Role | null = null;
  availableRooms: Room[] = [];
  availableDevices: Device[] = [];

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
    console.log('RoleManagementComponent initialized');
    this.loadRoles();
    this.loadRooms();
    this.loadDevices();
  }

  loadRoles() {
    console.log('Loading roles...');
    this.roleService.getRoles().subscribe({
      next: (roles) => {
        console.log('Roles loaded:', roles);
        this.roles = roles.map(role => ({ ...role, isEditable: true }));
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
      next: (devices) => this.availableDevices = devices,
      error: (err) => console.error('Failed to load devices', err)
    });
  }

  onRoleClick(role: Role) {
    console.log('onRoleClick triggered for role:', role);
    this.selectRole(role);
  }

  selectRole(role: Role) {
    console.log('Role clicked:', role);
    if (!role.isEditable) {
      console.log('Role not editable');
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
    const icons: Record<string, string> = {
      'sensor': '📡',
      'safety': '🚨',
      'security': '🔒',
      'control': '🎛️'
    };
    return icons[type] || '📱';
  }

  saveRole() {
    if (!this.selectedRole) return;

    this.roleService.updateRole(this.selectedRole.id, this.editForm).subscribe({
      next: () => {
        console.log('Role updated successfully');
        this.closeEditor();
        this.loadRoles();
      },
      error: (err) => console.error('Failed to update role', err)
    });
  }
}
