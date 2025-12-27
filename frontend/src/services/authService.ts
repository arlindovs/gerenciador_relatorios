import { api, setAuthTokens, clearAuthTokens } from './api';
import { ApiResponse, LoginResponse, User } from '../types';

export const authService = {
    login: async (identifier: string, password: string): Promise<LoginResponse> => {
        const response = await api.post<ApiResponse<LoginResponse>>('/auth/login', {
            identifier,
            password,
        });
        const { accessToken, refreshToken } = response.data.data;
        setAuthTokens(accessToken, refreshToken);
        return response.data.data;
    },

    logout: (): void => {
        clearAuthTokens();
    },

    getMe: async (): Promise<User> => {
        const response = await api.get<ApiResponse<User>>('/auth/me');
        return response.data.data;
    },

    getStoredUser: (): User | null => {
        const userStr = localStorage.getItem('user');
        return userStr ? JSON.parse(userStr) : null;
    },

    setStoredUser: (user: User): void => {
        localStorage.setItem('user', JSON.stringify(user));
    },

    clearStoredUser: (): void => {
        localStorage.removeItem('user');
    },

    changePassword: async (currentPassword: string, newPassword: string): Promise<void> => {
        await api.post('/auth/change-password', {
            currentPassword,
            newPassword,
        });
    },
};
