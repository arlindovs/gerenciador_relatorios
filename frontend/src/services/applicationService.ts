import { api } from './api';
import { ApiResponse, Application, ApplicationVersion, ApplicationFile } from '../types';

export const applicationService = {
    getAll: async (): Promise<Application[]> => {
        const response = await api.get<ApiResponse<Application[]>>('/applications');
        return response.data.data;
    },

    getById: async (id: number): Promise<Application> => {
        const response = await api.get<ApiResponse<Application>>(`/applications/${id}`);
        return response.data.data;
    },

    getVersions: async (applicationId: number): Promise<ApplicationVersion[]> => {
        const response = await api.get<ApiResponse<ApplicationVersion[]>>(`/applications/${applicationId}/versions`);
        return response.data.data;
    },

    getVersionFiles: async (versionId: number): Promise<ApplicationFile[]> => {
        const response = await api.get<ApiResponse<ApplicationFile[]>>(`/applications/versions/${versionId}/files`);
        return response.data.data;
    },

    create: async (
        data: {
            name: string;
            description?: string;
            supportVisible?: boolean;
            versionNumber: string;
            changelog: string;
        },
        files: File[]
    ): Promise<Application> => {
        const formData = new FormData();
        formData.append('name', data.name);
        if (data.description) formData.append('description', data.description);
        if (data.supportVisible !== undefined) formData.append('supportVisible', String(data.supportVisible));
        formData.append('versionNumber', data.versionNumber);
        formData.append('changelog', data.changelog);

        files.forEach(file => {
            formData.append('files', file);
        });

        const response = await api.post<ApiResponse<Application>>('/applications', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
        return response.data.data;
    },

    uploadVersion: async (
        applicationId: number,
        versionNumber: string,
        changelog: string,
        files: File[]
    ): Promise<ApplicationVersion> => {
        const formData = new FormData();
        formData.append('versionNumber', versionNumber);
        formData.append('changelog', changelog);

        files.forEach(file => {
            formData.append('files', file);
        });

        const response = await api.post<ApiResponse<ApplicationVersion>>(
            `/applications/${applicationId}/versions`,
            formData,
            { headers: { 'Content-Type': 'multipart/form-data' } }
        );
        return response.data.data;
    },

    download: async (applicationIds: number[]): Promise<Blob> => {
        const response = await api.post(
            '/applications/download',
            { applicationIds },
            { responseType: 'blob' }
        );
        return response.data;
    },

    downloadVersion: async (versionId: number): Promise<Blob> => {
        const response = await api.get(
            `/applications/versions/${versionId}/download`,
            { responseType: 'blob' }
        );
        return response.data;
    },

    updateSupportVisible: async (applicationId: number, supportVisible: boolean): Promise<Application> => {
        const response = await api.patch<ApiResponse<Application>>(
            `/applications/${applicationId}/visibility`,
            { supportVisible }
        );
        return response.data.data;
    },

    updateApplication: async (
        applicationId: number,
        data: { description?: string }
    ): Promise<Application> => {
        const response = await api.patch<ApiResponse<Application>>(
            `/applications/${applicationId}`,
            data
        );
        return response.data.data;
    },

    updateVersion: async (versionId: number, changelog: string): Promise<ApplicationVersion> => {
        const response = await api.patch<ApiResponse<ApplicationVersion>>(
            `/applications/versions/${versionId}`,
            { changelog }
        );
        return response.data.data;
    },

    deleteVersion: async (versionId: number): Promise<void> => {
        await api.delete(`/applications/versions/${versionId}`);
    },

    updateValidationStatus: async (
        versionId: number,
        status: 'pending' | 'approved'
    ): Promise<ApplicationVersion> => {
        const response = await api.patch<ApiResponse<ApplicationVersion>>(
            `/applications/versions/${versionId}/validation`,
            { status }
        );
        return response.data.data;
    },

    replaceVersionFiles: async (
        versionId: number,
        files: File[]
    ): Promise<ApplicationVersion> => {
        const formData = new FormData();
        files.forEach(file => {
            formData.append('files', file);
        });

        const response = await api.put<ApiResponse<ApplicationVersion>>(
            `/applications/versions/${versionId}/files`,
            formData,
            { headers: { 'Content-Type': 'multipart/form-data' } }
        );
        return response.data.data;
    },
};
