import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User } from '../types';
import { authService } from '../services/authService';
import { isAuthenticated } from '../services/api';

interface AuthContextType {
    user: User | null;
    loading: boolean;
    login: (identifier: string, password: string) => Promise<void>;
    logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const initAuth = async () => {
            if (isAuthenticated()) {
                try {
                    const userData = await authService.getMe();
                    setUser(userData);
                    authService.setStoredUser(userData);
                } catch {
                    authService.logout();
                    authService.clearStoredUser();
                }
            }
            setLoading(false);
        };

        initAuth();
    }, []);

    const login = async (identifier: string, password: string) => {
        const { user: userData } = await authService.login(identifier, password);
        setUser(userData);
        authService.setStoredUser(userData);
    };

    const logout = () => {
        authService.logout();
        authService.clearStoredUser();
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{ user, loading, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = (): AuthContextType => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
