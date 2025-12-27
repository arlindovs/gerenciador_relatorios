// API Response types
export interface ApiResponse<T> {
    success: boolean;
    data: T;
    message?: string;
}

// User types
export interface User {
    id: number;
    name: string;
    login: string | null;
    email: string;
    role: 'developer' | 'support' | 'admin' | 'qa';
    isActive: boolean;
    createdAt: string;
}

export interface CreateUserData {
    name: string;
    login: string;
    email: string;
    password: string;
    role: 'developer' | 'support' | 'admin' | 'qa';
}

export interface UpdateUserData {
    name?: string;
    login?: string;
    email?: string;
    password?: string;
    role?: 'developer' | 'support' | 'admin' | 'qa';
    isActive?: boolean;
}

export interface LoginResponse {
    accessToken: string;
    refreshToken: string;
    user: User;
}

// Client types
export interface Client {
    id: number;
    name: string;
    clientKey: string;
    platformType: string | null;
    activeVersion: string | null;
    observations: string | null;
    isActive: boolean;
    createdAt: string;
}

// Report types
export interface Report {
    id: number;
    name: string;
    description: string | null;
    type: 'global' | 'exclusive';
    supportVisible: boolean;
    latestVersion?: string;
    latestVersionStatus?: 'pending' | 'approved';
    createdAt: string;
    createdBy: number | null;
    versions?: ReportVersion[];
    assignedClients?: number[];
    assignedClientNames?: string[];
}

export interface ReportVersion {
    id: number;
    reportId: number;
    versionNumber: string; // Changed to string (e.g., "20251201")
    jrxmlPath: string | null;
    jasperPath: string | null;
    changelog: string;
    validationStatus: 'pending' | 'approved';
    validatedBy: number | null;
    validatedAt: string | null;
    uploadedBy: number;
    uploadedAt: string;
    files?: ReportFile[];
}

export interface ReportFile {
    id: number;
    versionId: number;
    fileType: 'jrxml' | 'jasper' | 'image' | 'other';
    fileName: string;
    filePath: string;
}

export interface ReportDependency {
    id: number;
    parentReportId: number;
    dependencyType: 'subreport' | 'image';
    dependencyName: string;
    filePath: string;
}

// Deployment types
export interface Deployment {
    id: number;
    clientId: number;
    clientName?: string;
    clientKey?: string;
    reportId: number;
    reportName?: string;
    versionId: number;
    versionNumber?: string;
    isOverride: boolean;
    deployedBy: number;
    deployedAt: string;
}

export interface GlobalDeployment {
    id: number;
    reportId: number;
    reportName?: string;
    versionId: number;
    versionNumber?: string;
    deployedBy: number;
    deployedAt: string;
}

export interface DeploymentConflict {
    clientId: number;
    clientName: string;
    currentVersionId: number;
    currentVersionNumber: string;
    isOverride: boolean;
}

export interface DeploymentResult {
    deployments: Deployment[];
    conflicts: DeploymentConflict[];
}

// Audit types
export interface AuditLog {
    id: number;
    userId: number | null;
    userName: string | null;
    action: string;
    entityType: string;
    entityId: number | null;
    details: Record<string, unknown> | null;
    ipAddress: string | null;
    createdAt: string;
}

// Application types
export interface Application {
    id: number;
    name: string;
    description: string | null;
    supportVisible: boolean;
    latestVersion?: string;
    latestVersionStatus?: 'pending' | 'approved';
    createdAt: string;
    createdBy: number | null;
    versions?: ApplicationVersion[];
}

export interface ApplicationVersion {
    id: number;
    applicationId: number;
    versionNumber: string;
    changelog: string;
    validationStatus: 'pending' | 'approved';
    validatedBy: number | null;
    validatedAt: string | null;
    uploadedBy: number;
    uploadedAt: string;
    files?: ApplicationFile[];
}

export interface ApplicationFile {
    id: number;
    versionId: number;
    fileName: string;
    filePath: string | null;
    arquivoId: number | null;
    fileSize: number | null;
    mimeType: string | null;
}
