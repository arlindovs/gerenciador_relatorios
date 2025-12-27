export interface CreateReportDTO {
    name: string;
    description?: string;
    type: 'global' | 'exclusive';
    supportVisible?: boolean; // Visible to support users (default: true)
    clientIds?: number[]; // Required if type is 'exclusive'
}

export interface ReportDTO {
    id: number;
    name: string;
    description: string | null;
    type: 'global' | 'exclusive';
    supportVisible: boolean;
    createdAt: Date;
    createdBy: number | null;
    latestVersion?: string;
    latestVersionStatus?: 'pending' | 'approved';
    versions?: ReportVersionDTO[];
    assignedClients?: number[];
    assignedClientNames?: string[];
}

export interface ReportVersionDTO {
    id: number;
    reportId: number;
    versionNumber: string; // Changed from number to string (e.g., "20251201")
    jrxmlPath: string | null;
    jasperPath: string | null;
    changelog: string;
    validationStatus: 'pending' | 'approved';
    validatedBy: number | null;
    validatedAt: Date | null;
    uploadedBy: number;
    uploadedAt: Date;
    files?: ReportFileDTO[];
}

export interface UploadVersionDTO {
    versionNumber: string; // Required manual version (e.g., "20251201")
    changelog: string;
}

export interface ReportFileDTO {
    id: number;
    versionId: number;
    fileType: 'jrxml' | 'jasper' | 'image' | 'other';
    fileName: string;
    filePath: string | null; // Legacy - nullable
    arquivoId: number | null; // Reference to database file storage
    fileSize: number | null;
    mimeType: string | null;
}

export interface ReportDependencyDTO {
    id: number;
    parentReportId: number;
    dependencyType: 'subreport' | 'image';
    dependencyName: string;
    filePath: string | null; // Legacy - nullable
    arquivoId: number | null; // Reference to database file storage
}

export interface ArquivoMetaDTO {
    id: number;
    fileName: string;
    fileSize: number;
    mimeType: string;
    uploadedAt: Date;
}
