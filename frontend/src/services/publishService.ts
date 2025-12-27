import { api } from './api';

export interface PublishRequest {
    reportIds?: number[];
    applicationIds?: number[];
    versionIds?: number[];
    clientKeys: string[];
    description?: string;
}

export interface PublishResult {
    success: boolean;
    fileName: string;
    hashCode: string;
    publishedAt: string;
    clientKeys: string[];
    filesPublished: string[];
}

export const publishService = {
    publish: async (data: PublishRequest): Promise<PublishResult> => {
        const response = await api.post<PublishResult>('/publish', data);
        return response.data;
    },
};
