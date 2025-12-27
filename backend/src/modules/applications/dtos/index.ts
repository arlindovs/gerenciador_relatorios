export interface CreateApplicationDTO {
    name: string;
    description?: string;
    supportVisible?: boolean;
}

export interface ApplicationDTO {
    id: number;
    name: string;
    description: string | null;
    supportVisible: boolean;
    createdAt: Date;
    createdBy: number | null;
    latestVersion?: string;
    latestVersionStatus?: 'pending' | 'approved';
    versions?: ApplicationVersionDTO[];
}

export interface ApplicationVersionDTO {
    id: number;
    applicationId: number;
    versionNumber: string;
    changelog: string;
    validationStatus: 'pending' | 'approved';
    validatedBy: number | null;
    validatedAt: Date | null;
    uploadedBy: number;
    uploadedAt: Date;
    files?: ApplicationFileDTO[];
}

export interface UploadApplicationVersionDTO {
    versionNumber: string;
    changelog: string;
}

export interface ApplicationFileDTO {
    id: number;
    versionId: number;
    fileName: string;
    filePath: string | null;
    arquivoId: number | null;
    fileSize: number | null;
    mimeType: string | null;
}
