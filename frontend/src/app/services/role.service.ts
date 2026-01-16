import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface Role {
    id: string;
    name: string;
    description: string;
    isActive: boolean;
    isSystemRole?: boolean;
    icon?: string;
    category?: string;
    userCount?: number;
    isEditable?: boolean;
    permissions?: {
        canManageUsers: boolean;
        canManageRoles: boolean;
        canManageDevices: boolean;
        canManageRules: boolean;
        canManageScenes: boolean;
        canManageSystem: boolean;
    };
    allowedRooms?: string[];
    allowedDevices?: string[];
}

export interface Room {
    id: string;
    name: string;
    deviceCount: number;
}

export interface Device {
    id: string;
    name: string;
    type: string;
    room: string;
}

export interface UpdateRoleRequest {
    name: string;
    description: string;
    isActive: boolean;
    permissions: {
        canManageUsers: boolean;
        canManageRoles: boolean;
        canManageDevices: boolean;
        canManageRules: boolean;
        canManageScenes: boolean;
        canManageSystem: boolean;
    };
    allowedRooms: string[];
    allowedDevices: string[];
}

@Injectable({
    providedIn: 'root'
})
export class RoleService {
    private apiUrl = `${environment.apiUrl || 'http://localhost:5083/api'}/role`;

    constructor(private http: HttpClient) { }

    getRoles(): Observable<Role[]> {
        return this.http.get<Role[]>(this.apiUrl);
    }

    getRoleById(id: string): Observable<Role> {
        return this.http.get<Role>(`${this.apiUrl}/${id}`);
    }

    updateRole(id: string, role: UpdateRoleRequest): Observable<any> {
        return this.http.put(`${this.apiUrl}/${id}`, role);
    }

    deleteRole(id: string): Observable<any> {
        return this.http.delete(`${this.apiUrl}/${id}`);
    }

    createRole(role: any): Observable<any> {
        return this.http.post(this.apiUrl, role);
    }

    getAvailableRooms(): Observable<Room[]> {
        return this.http.get<Room[]>(`${this.apiUrl}/rooms`);
    }

    getAvailableDevices(): Observable<Device[]> {
        return this.http.get<Device[]>(`${this.apiUrl}/devices`);
    }
}
