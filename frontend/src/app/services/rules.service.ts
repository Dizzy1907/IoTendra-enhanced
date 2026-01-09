import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export type RuleType = 'threshold' | 'no_data' | 'spike';
export type Operator = '>' | '<' | '=' | '>=' | '<=';
export type NotificationMethod = 'email' | 'sms' | 'web';

export interface AutomationRule {
    id?: string;
    name: string;
    triggerDevice: string;
    condition: string;
    actionDevice: string;
    action: string;
    actionParameters?: string;
    cooldownSeconds?: number;
    isActive?: boolean;
    // Enhanced fields
    ruleType?: RuleType;
    operator?: Operator;
    threshold?: number;
    notificationMethods?: NotificationMethod[];
}

export interface RuleDevice {
    id: string;
    name: string;
    type: string;
    isActive: boolean;
    subAccountId?: string;
}

@Injectable({
    providedIn: 'root'
})
export class RulesService {
    private apiUrl = `${environment.apiUrl}/rules`;
    private devicesUrl = `${environment.apiUrl}/devices`;

    constructor(private http: HttpClient) { }

    getRules(): Observable<AutomationRule[]> {
        return this.http.get<AutomationRule[]>(this.apiUrl);
    }

    getDevices(): Observable<RuleDevice[]> {
        return this.http.get<RuleDevice[]>(this.devicesUrl);
    }

    createRule(rule: AutomationRule): Observable<any> {
        return this.http.post(this.apiUrl, rule);
    }

    updateRule(id: string, rule: AutomationRule): Observable<any> {
        return this.http.put(`${this.apiUrl}/${id}`, rule);
    }

    deleteRule(id: string): Observable<any> {
        return this.http.delete(`${this.apiUrl}/${id}`);
    }

    // Helper to build condition string from user selections
    buildCondition(ruleType: RuleType, operator: Operator, threshold: number): string {
        switch (ruleType) {
            case 'threshold':
                return `Value ${operator} ${threshold}`;
            case 'no_data':
                return `NoData > ${threshold}`;
            case 'spike':
                return `SpikePercent > ${threshold}`;
            default:
                return `Value ${operator} ${threshold}`;
        }
    }
}
