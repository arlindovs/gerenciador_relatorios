import { api } from './api';
import { ApiResponse, Report, ReportVersion, ReportDependency, ReportFile } from '../types';

export const reportService = {
    getAll: async (): Promise<Report[]> => {
        const response = await api.get<ApiResponse<Report[]>>('/reports');
        return response.data.data;
    },

    getById: async (id: number): Promise<Report> => {
        const response = await api.get<ApiResponse<Report>>(`/reports/${id}`);
        return response.data.data;
    },

    getVersions: async (reportId: number): Promise<ReportVersion[]> => {
        const response = await api.get<ApiResponse<ReportVersion[]>>(`/reports/${reportId}/versions`);
        return response.data.data;
    },

    getVersionFiles: async (versionId: number): Promise<ReportFile[]> => {
        const response = await api.get<ApiResponse<ReportFile[]>>(`/reports/versions/${versionId}/files`);
        return response.data.data;
    },

    create: async (
        data: {
            name: string;
            description?: string;
            type: 'global' | 'exclusive';
            supportVisible?: boolean;
            clientIds?: number[];
            versionNumber: string;
            changelog: string;
        },
        files: File[]
    ): Promise<Report> => {
        const formData = new FormData();
        formData.append('name', data.name);
        if (data.description) formData.append('description', data.description);
        formData.append('type', data.type);
        if (data.supportVisible !== undefined) formData.append('supportVisible', String(data.supportVisible));
        if (data.clientIds) formData.append('clientIds', JSON.stringify(data.clientIds));
        formData.append('versionNumber', data.versionNumber);
        formData.append('changelog', data.changelog);

        files.forEach(file => {
            formData.append('files', file);
        });

        const response = await api.post<ApiResponse<Report>>('/reports', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
        return response.data.data;
    },

    uploadVersion: async (
        reportId: number,
        versionNumber: string,
        changelog: string,
        files: File[]
    ): Promise<ReportVersion> => {
        const formData = new FormData();
        formData.append('versionNumber', versionNumber);
        formData.append('changelog', changelog);

        files.forEach(file => {
            formData.append('files', file);
        });

        const response = await api.post<ApiResponse<ReportVersion>>(
            `/reports/${reportId}/versions`,
            formData,
            { headers: { 'Content-Type': 'multipart/form-data' } }
        );
        return response.data.data;
    },

    download: async (reportIds: number[], type: 'functional' | 'source'): Promise<Blob> => {
        const response = await api.post(
            '/reports/download',
            { reportIds, type },
            { responseType: 'blob' }
        );
        return response.data;
    },

    downloadVersion: async (versionId: number, type: 'functional' | 'source'): Promise<Blob> => {
        const response = await api.get(
            `/reports/versions/${versionId}/download/${type}`,
            { responseType: 'blob' }
        );
        return response.data;
    },

    getDependencies: async (reportId: number): Promise<ReportDependency[]> => {
        const response = await api.get<ApiResponse<ReportDependency[]>>(`/reports/${reportId}/dependencies`);
        return response.data.data;
    },

    addDependency: async (
        reportId: number,
        type: 'subreport' | 'image',
        name: string,
        file: File
    ): Promise<ReportDependency> => {
        const formData = new FormData();
        formData.append('type', type);
        formData.append('name', name);
        formData.append('file', file);

        const response = await api.post<ApiResponse<ReportDependency>>(
            `/reports/${reportId}/dependencies`,
            formData,
            { headers: { 'Content-Type': 'multipart/form-data' } }
        );
        return response.data.data;
    },

    updateSupportVisible: async (reportId: number, supportVisible: boolean): Promise<Report> => {
        const response = await api.patch<ApiResponse<Report>>(
            `/reports/${reportId}/visibility`,
            { supportVisible }
        );
        return response.data.data;
    },

    updateReport: async (
        reportId: number,
        data: { description?: string; type?: 'global' | 'exclusive'; clientIds?: number[] }
    ): Promise<Report> => {
        const response = await api.patch<ApiResponse<Report>>(
            `/reports/${reportId}`,
            data
        );
        return response.data.data;
    },

    updateVersion: async (versionId: number, changelog: string): Promise<ReportVersion> => {
        const response = await api.patch<ApiResponse<ReportVersion>>(
            `/reports/versions/${versionId}`,
            { changelog }
        );
        return response.data.data;
    },

    deleteVersion: async (versionId: number): Promise<void> => {
        await api.delete(`/reports/versions/${versionId}`);
    },

    updateValidationStatus: async (
        versionId: number,
        status: 'pending' | 'approved'
    ): Promise<ReportVersion> => {
        const response = await api.patch<ApiResponse<ReportVersion>>(
            `/reports/versions/${versionId}/validation`,
            { status }
        );
        return response.data.data;
    },

    replaceVersionFiles: async (
        versionId: number,
        files: File[]
    ): Promise<ReportVersion> => {
        const formData = new FormData();
        files.forEach(file => {
            formData.append('files', file);
        });

        const response = await api.put<ApiResponse<ReportVersion>>(
            `/reports/versions/${versionId}/files`,
            formData,
            { headers: { 'Content-Type': 'multipart/form-data' } }
        );
        return response.data.data;
    },
};
