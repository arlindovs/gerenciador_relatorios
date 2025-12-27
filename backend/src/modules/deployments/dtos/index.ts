export interface DeploymentDTO {
    id: number;
    clientId: number;
    clientName?: string;
    clientKey?: string;
    reportId: number;
    reportName?: string;
    versionId: number;
    versionNumber?: number;
    isOverride: boolean;
    deployedBy: number;
    deployedAt: Date;
}

export interface GlobalDeploymentDTO {
    id: number;
    reportId: number;
    reportName?: string;
    versionId: number;
    versionNumber?: number;
    deployedBy: number;
    deployedAt: Date;
}

export interface CreateDeploymentDTO {
    reportId: number;
    versionId: number;
    clientIds: number[];
    isOverride?: boolean;
}

export interface CreateGlobalDeploymentDTO {
    reportId: number;
    versionId: number;
}

export interface DeploymentConflict {
    clientId: number;
    clientName: string;
    currentVersionId: number;
    currentVersionNumber: number;
    isOverride: boolean;
}
