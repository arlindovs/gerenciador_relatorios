import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authService, userService } from '../services/AuthService';
import { ValidationError } from '../../../shared/errors/AppError';

const loginSchema = z.object({
    identifier: z.string().min(1, 'Email or login is required'), // Can be email or login
    password: z.string().min(6, 'Password must be at least 6 characters'),
});

const createUserSchema = z.object({
    name: z.string().min(2, 'Name must be at least 2 characters'),
    login: z.string().min(3, 'Login must be at least 3 characters').regex(/^[a-zA-Z0-9._-]+$/, 'Login can only contain letters, numbers, dots, underscores and hyphens'),
    email: z.string().email('Invalid email format'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    role: z.enum(['developer', 'support', 'admin', 'qa']),
});

const updateUserSchema = z.object({
    name: z.string().min(2, 'Name must be at least 2 characters').optional(),
    login: z.string().min(3, 'Login must be at least 3 characters').regex(/^[a-zA-Z0-9._-]+$/, 'Login can only contain letters, numbers, dots, underscores and hyphens').optional(),
    email: z.string().email('Invalid email format').optional(),
    password: z.string().min(6, 'Password must be at least 6 characters').optional(),
    role: z.enum(['developer', 'support', 'admin', 'qa']).optional(),
    isActive: z.union([z.boolean(), z.number().transform(val => Boolean(val))]).optional(),
});

const refreshSchema = z.object({
    refreshToken: z.string().min(1, 'Refresh token is required'),
});

const changePasswordSchema = z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string().min(6, 'New password must be at least 6 characters'),
});

export class AuthController {
    async login(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const validation = loginSchema.safeParse(req.body);
            if (!validation.success) {
                throw new ValidationError(validation.error.issues[0].message);
            }

            const result = await authService.login(validation.data);

            res.json({
                success: true,
                data: result,
            });
        } catch (error) {
            next(error);
        }
    }

    async refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const validation = refreshSchema.safeParse(req.body);
            if (!validation.success) {
                throw new ValidationError(validation.error.issues[0].message);
            }

            const result = await authService.refreshToken(validation.data.refreshToken);

            res.json({
                success: true,
                data: result,
            });
        } catch (error) {
            next(error);
        }
    }

    async me(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const user = await userService.getUserById(req.user!.userId);

            res.json({
                success: true,
                data: user,
            });
        } catch (error) {
            next(error);
        }
    }

    async changePassword(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const validation = changePasswordSchema.safeParse(req.body);
            if (!validation.success) {
                throw new ValidationError(validation.error.issues[0].message);
            }

            await authService.changePassword(
                req.user!.userId,
                validation.data.currentPassword,
                validation.data.newPassword
            );

            res.json({
                success: true,
                message: 'Password changed successfully',
            });
        } catch (error) {
            next(error);
        }
    }
}

export class UserController {
    async create(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const validation = createUserSchema.safeParse(req.body);
            if (!validation.success) {
                throw new ValidationError(validation.error.issues[0].message);
            }

            const user = await userService.createUser(validation.data);

            res.status(201).json({
                success: true,
                data: user,
            });
        } catch (error) {
            next(error);
        }
    }

    async list(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const users = await userService.getAllUsers();

            res.json({
                success: true,
                data: users,
            });
        } catch (error) {
            next(error);
        }
    }

    async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const id = parseInt(req.params.id, 10);
            if (isNaN(id)) {
                throw new ValidationError('Invalid user ID');
            }

            const user = await userService.getUserById(id);

            res.json({
                success: true,
                data: user,
            });
        } catch (error) {
            next(error);
        }
    }

    async update(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const id = parseInt(req.params.id, 10);
            if (isNaN(id)) {
                throw new ValidationError('Invalid user ID');
            }

            const validation = updateUserSchema.safeParse(req.body);
            if (!validation.success) {
                throw new ValidationError(validation.error.issues[0].message);
            }

            const user = await userService.updateUser(id, validation.data);

            res.json({
                success: true,
                data: user,
            });
        } catch (error) {
            next(error);
        }
    }

    async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const id = parseInt(req.params.id, 10);
            if (isNaN(id)) {
                throw new ValidationError('Invalid user ID');
            }

            await userService.deleteUser(id);

            res.json({
                success: true,
                message: 'User deleted successfully',
            });
        } catch (error) {
            next(error);
        }
    }
}

export const authController = new AuthController();
export const userController = new UserController();
