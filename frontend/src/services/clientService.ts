import { api } from './api';
import { ApiResponse, Client } from '../types';

export const clientService = {
    getAll: async (): Promise<Client[]> => {
        const response = await api.get<ApiResponse<Client[]>>('/clients');
        return response.data.data;
    },

    getById: async (id: number): Promise<Client> => {
        const response = await api.get<ApiResponse<Client>>(`/clients/${id}`);
        return response.data.data;
    },

    create: async (data: {
        name: string;
        clientKey?: string;
        platformType?: string;
        activeVersion?: string;
        observations?: string;
    }): Promise<Client> => {
        const response = await api.post<ApiResponse<Client>>('/clients', data);
        return response.data.data;
    },

    update: async (id: number, data: {
        name?: string;
        isActive?: boolean;
        platformType?: string;
        activeVersion?: string;
        observations?: string;
    }): Promise<Client> => {
        const response = await api.put<ApiResponse<Client>>(`/clients/${id}`, data);
        return response.data.data;
    },

    deactivate: async (id: number): Promise<void> => {
        await api.delete(`/clients/${id}`);
    },
};

