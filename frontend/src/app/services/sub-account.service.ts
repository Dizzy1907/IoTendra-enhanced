import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface SubAccount {
    id: string;
    name: string;
    description?: string;
    createdAt: string;
    /** Floor-plan position in grid units (12 x 8); null = not placed. */
    planX?: number | null;
    planY?: number | null;
    planW?: number | null;
    planH?: number | null;
}

export interface CreateSubAccountRequest {
    name: string;
    description?: string;
}

export interface AssignUserRequest {
    username: string;
}

@Injectable({
    providedIn: 'root'
})
export class SubAccountService {
    private apiUrl = `${environment.apiUrl || 'http://localhost:5083/api'}/SubAccount`;

    constructor(private http: HttpClient) { }

    getAll(): Observable<SubAccount[]> {
        return this.http.get<SubAccount[]>(this.apiUrl);
    }

    get(id: string): Observable<SubAccount> {
        return this.http.get<SubAccount>(`${this.apiUrl}/${id}`);
    }

    create(request: CreateSubAccountRequest): Observable<SubAccount> {
        return this.http.post<SubAccount>(this.apiUrl, request);
    }

    update(id: string, request: CreateSubAccountRequest): Observable<any> {
        return this.http.put(`${this.apiUrl}/${id}`, request);
    }

    /** Saves plan positions for the given rooms in one request (Admin only). */
    saveLayout(rooms: { id: string; x: number; y: number; w: number; h: number }[]): Observable<void> {
        return this.http.put<void>(`${this.apiUrl}/layout`, rooms);
    }

    delete(id: string): Observable<any> {
        return this.http.delete(`${this.apiUrl}/${id}`);
    }

    assignUser(id: string, username: string): Observable<any> {
        const payload: AssignUserRequest = { username };
        return this.http.post(`${this.apiUrl}/${id}/users`, payload);
    }
}
