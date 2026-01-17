export enum SceneTemplateType {
    GoodMorning = 0,
    CinemaMode = 1,
    Away = 2,
    Relax = 3,
    Custom = 4
}

export interface SmartScene {
    id: string;
    name: string;
    description?: string;
    imageUrl?: string;
    roomName: string;
    templateType: SceneTemplateType;
    actionCommand?: string;
    cronExpression?: string;
    isEnabled: boolean;
    lastRunAt?: Date;
    nextRun?: Date; // Computed on frontend if needed or returned
    allowedRoleIds?: string[]; // New field for role restrictions
}

export interface CreateSmartSceneRequest {
    name: string;
    roomName?: string;
    roomNames?: string[];
    templateType: SceneTemplateType;
    config?: SmartSceneConfig;
    actionCommand?: string;
    cronExpression?: string;
    imageUrl?: string;
    description?: string;
    allowedRoleIds?: string[]; // New field for role restrictions
}

export interface UpdateSmartSceneRequest {
    name: string;
    description?: string;
    imageUrl?: string;
    cronExpression?: string;
    isEnabled: boolean;
    config?: SmartSceneConfig;
    allowedRoleIds?: string[];
}

export interface SmartSceneConfig {
    roomNames: string[];
    triggers: SceneTrigger[];
    schedule?: SceneSchedule;
}

export interface SceneTrigger {
    room: string;
    sensorType: string;
    condition: string;
    threshold?: number;
    actions: SceneAction[];
}

export interface SceneAction {
    room: string;
    deviceId: string;
    deviceName: string; // Backend expects this

    // Action Type
    actionType: 'SET_STATE' | 'SET_TEMPERATURE' | 'NOTIFY';

    // For SET_STATE (Lights, Curtains)
    targetState?: 'ON' | 'OFF' | 'DIM'; // Backend expects this
    dimPercentage?: number;

    // For SET_TEMPERATURE
    targetTemperature?: number;
    tempUnit?: 'C' | 'F';

    // For NOTIFY
    notificationMessage?: string;
}

export interface SceneSchedule {
    cron: string;
    days: string[];
    time: string;
}

export interface SceneTemplate {
    type: SceneTemplateType;
    allowedSensors: string[];
    description: string;
}
