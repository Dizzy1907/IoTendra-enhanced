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

export interface UpdateRoleRequest {
    name: string;
    description: string;
    isActive: boolean;
    /** What the role works like: Adult (the whole home) or Child (only chosen rooms). */
    category?: string;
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

    createRole(role: { name: string; description: string; category: string }): Observable<Role> {
        return this.http.post<Role>(this.apiUrl, role);
    }

    updateRole(id: string, role: UpdateRoleRequest): Observable<any> {
        return this.http.put(`${this.apiUrl}/${id}`, role);
    }

    deleteRole(id: string): Observable<any> {
        return this.http.delete(`${this.apiUrl}/${id}`);
    }

    getAvailableRooms(): Observable<Room[]> {
        return this.http.get<Room[]>(`${this.apiUrl}/rooms`);
    }
}
