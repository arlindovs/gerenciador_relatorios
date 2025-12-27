export interface CreateUserDTO {
    name: string;
    login: string;
    email: string;
    password: string;
    role: 'developer' | 'support' | 'admin' | 'qa';
}

export interface UpdateUserDTO {
    name?: string;
    login?: string;
    email?: string;
    password?: string;
    role?: 'developer' | 'support' | 'admin' | 'qa';
    isActive?: boolean;
}

export interface UserDTO {
    id: number;
    name: string;
    login: string | null;
    email: string;
    role: 'developer' | 'support' | 'admin' | 'qa';
    isActive: boolean;
    createdAt: Date;
}

export interface LoginDTO {
    identifier: string; // Can be email or login
    password: string;
}

export interface TokenResponseDTO {
    accessToken: string;
    refreshToken: string;
    user: UserDTO;
}

export interface ChangePasswordDTO {
    currentPassword: string;
    newPassword: string;
}
