import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { userRepository } from '../repositories/UserRepository';
import { CreateUserDTO, UpdateUserDTO, LoginDTO, TokenResponseDTO, UserDTO } from '../dtos';
import { env } from '../../../config/env';
import { UnauthorizedError, ConflictError, NotFoundError } from '../../../shared/errors/AppError';
import { AuthPayload } from '../../../shared/infra/http/middlewares/authMiddleware';

export class AuthService {
    async login(data: LoginDTO): Promise<TokenResponseDTO> {
        // Find user by email OR login
        const user = await userRepository.findByIdentifier(data.identifier);

        if (!user) {
            throw new UnauthorizedError('Invalid credentials');
        }

        if (!user.is_active) {
            throw new UnauthorizedError('User account is inactive');
        }

        const isPasswordValid = await bcrypt.compare(data.password, user.password_hash);

        if (!isPasswordValid) {
            throw new UnauthorizedError('Invalid credentials');
        }

        const payload: AuthPayload = {
            userId: user.id,
            email: user.email,
            role: user.role,
        };

        const accessToken = jwt.sign(payload, env.JWT_SECRET, {
            expiresIn: env.JWT_EXPIRES_IN as string,
        } as SignOptions);

        const refreshToken = jwt.sign(payload, env.JWT_SECRET, {
            expiresIn: env.JWT_REFRESH_EXPIRES_IN as string,
        } as SignOptions);

        return {
            accessToken,
            refreshToken,
            user: {
                id: user.id,
                name: user.name,
                login: user.login,
                email: user.email,
                role: user.role,
                isActive: user.is_active ?? true,
                createdAt: user.created_at,
            },
        };
    }

    async refreshToken(token: string): Promise<{ accessToken: string }> {
        try {
            const decoded = jwt.verify(token, env.JWT_SECRET) as AuthPayload;

            const user = await userRepository.findById(decoded.userId);
            if (!user) {
                throw new UnauthorizedError('User not found');
            }

            if (!user.isActive) {
                throw new UnauthorizedError('User account is inactive');
            }

            const payload: AuthPayload = {
                userId: user.id,
                email: user.email,
                role: user.role,
            };

            const accessToken = jwt.sign(payload, env.JWT_SECRET, {
                expiresIn: env.JWT_EXPIRES_IN as string,
            } as SignOptions);

            return { accessToken };
        } catch {
            throw new UnauthorizedError('Invalid refresh token');
        }
    }

    async changePassword(userId: number, currentPassword: string, newPassword: string): Promise<void> {
        // Get the user's current password hash
        const currentPasswordHash = await userRepository.getPasswordHashById(userId);

        if (!currentPasswordHash) {
            throw new NotFoundError('User not found');
        }

        // Verify current password
        const isCurrentPasswordValid = await bcrypt.compare(currentPassword, currentPasswordHash);

        if (!isCurrentPasswordValid) {
            throw new UnauthorizedError('Current password is incorrect');
        }

        // Hash the new password
        const newPasswordHash = await bcrypt.hash(newPassword, 12);

        // Update password in database
        await userRepository.updatePasswordById(userId, newPasswordHash);
    }
}

export class UserService {
    async createUser(data: CreateUserDTO): Promise<UserDTO> {
        // Check if email already exists
        if (await userRepository.emailExists(data.email)) {
            throw new ConflictError('Email already registered');
        }

        // Check if login already exists
        if (data.login && await userRepository.loginExists(data.login)) {
            throw new ConflictError('Login already in use');
        }

        // Hash password with bcrypt (strong hashing as per rules.md)
        const passwordHash = await bcrypt.hash(data.password, 12);

        return userRepository.create({
            ...data,
            passwordHash,
        });
    }

    async updateUser(id: number, data: UpdateUserDTO): Promise<UserDTO> {
        const existing = await userRepository.findById(id);
        if (!existing) {
            throw new NotFoundError('User not found');
        }

        // Check email uniqueness
        if (data.email && await userRepository.emailExists(data.email, id)) {
            throw new ConflictError('Email already in use');
        }

        // Check login uniqueness
        if (data.login && await userRepository.loginExists(data.login, id)) {
            throw new ConflictError('Login already in use');
        }

        let passwordHash: string | undefined;
        if (data.password) {
            passwordHash = await bcrypt.hash(data.password, 12);
        }

        const updated = await userRepository.update(id, {
            ...data,
            passwordHash,
        });

        if (!updated) {
            throw new NotFoundError('User not found');
        }

        return updated;
    }

    async deleteUser(id: number): Promise<void> {
        const existing = await userRepository.findById(id);
        if (!existing) {
            throw new NotFoundError('User not found');
        }
        await userRepository.delete(id);
    }

    async getAllUsers(): Promise<UserDTO[]> {
        return userRepository.findAll();
    }

    async getUserById(id: number): Promise<UserDTO> {
        const user = await userRepository.findById(id);
        if (!user) {
            throw new NotFoundError('User not found');
        }
        return user;
    }
}

export const authService = new AuthService();
export const userService = new UserService();
