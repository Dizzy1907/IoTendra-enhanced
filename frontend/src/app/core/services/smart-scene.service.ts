import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SmartScene, CreateSmartSceneRequest, UpdateSmartSceneRequest, SceneTemplate } from '../models/smart-scene.model';

@Injectable({
    providedIn: 'root'
})
export class SmartSceneService {
    private apiUrl = `${environment.apiUrl}/SmartScenes`;

    constructor(private http: HttpClient) { }

    getAll(): Observable<SmartScene[]> {
        return this.http.get<SmartScene[]>(this.apiUrl);
    }

    getRooms(): Observable<string[]> {
        return this.http.get<string[]>(`${this.apiUrl}/rooms`);
    }

    getTemplates(): Observable<SceneTemplate[]> {
        return this.http.get<SceneTemplate[]>(`${this.apiUrl}/templates`);
    }

    create(request: CreateSmartSceneRequest): Observable<string> {
        return this.http.post<string>(this.apiUrl, request);
    }

    update(id: string, request: UpdateSmartSceneRequest): Observable<void> {
        return this.http.put<void>(`${this.apiUrl}/${id}`, request);
    }

    delete(id: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${id}`);
    }

    toggle(id: string, isEnabled: boolean): Observable<any> {
        return this.http.patch(`${this.apiUrl}/${id}/toggle`, { isEnabled });
    }
}
