import { api } from './api';
import { ApiResponse, User, CreateUserData, UpdateUserData } from '../types';

export const userService = {
    getAll: async (): Promise<User[]> => {
        const response = await api.get<ApiResponse<User[]>>('/auth/users');
        return response.data.data;
    },

    getById: async (id: number): Promise<User> => {
        const response = await api.get<ApiResponse<User>>(`/auth/users/${id}`);
        return response.data.data;
    },

    create: async (data: CreateUserData): Promise<User> => {
        const response = await api.post<ApiResponse<User>>('/auth/users', data);
        return response.data.data;
    },

    update: async (id: number, data: UpdateUserData): Promise<User> => {
        const response = await api.put<ApiResponse<User>>(`/auth/users/${id}`, data);
        return response.data.data;
    },

    delete: async (id: number): Promise<void> => {
        await api.delete(`/auth/users/${id}`);
    },
};
