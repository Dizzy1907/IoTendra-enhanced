import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface AuditLog {
    id: string;
    username: string;
    actorUsername?: string;
    eventType: string;
    timestamp: Date;
    details?: string;
}

@Injectable({
    providedIn: 'root'
})
export class AuditLogService {
    private apiUrl = 'http://localhost:5083/api/auditlogs';

    constructor(private http: HttpClient) { }

    getRecentLogs(limit: number = 50): Observable<AuditLog[]> {
        return this.http.get<AuditLog[]>(`${this.apiUrl}?limit=${limit}`);
    }

    getLogsByUser(username: string, limit: number = 50): Observable<AuditLog[]> {
        return this.http.get<AuditLog[]>(`${this.apiUrl}/user/${username}?limit=${limit}`);
    }

    getLogsByType(eventType: string, limit: number = 50): Observable<AuditLog[]> {
        return this.http.get<AuditLog[]>(`${this.apiUrl}/type/${eventType}?limit=${limit}`);
    }
}
