import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../../../../config/env';
import { UnauthorizedError, ForbiddenError } from '../../../errors/AppError';

export interface AuthPayload {
    userId: number;
    email: string;
    role: 'developer' | 'support' | 'admin' | 'qa';
}

declare global {
    namespace Express {
        interface Request {
            user?: AuthPayload;
        }
    }
}

export const authMiddleware = (
    req: Request,
    _res: Response,
    next: NextFunction
): void => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader) {
            throw new UnauthorizedError('No token provided');
        }

        const [scheme, token] = authHeader.split(' ');

        if (!/^Bearer$/i.test(scheme)) {
            throw new UnauthorizedError('Token malformed');
        }

        const decoded = jwt.verify(token, env.JWT_SECRET) as AuthPayload;
        req.user = decoded;

        next();
    } catch (error) {
        if (error instanceof jwt.JsonWebTokenError) {
            throw new UnauthorizedError('Invalid token');
        }
        throw error;
    }
};

export const requireRole = (...roles: Array<'developer' | 'support' | 'admin' | 'qa'>) => {
    return (req: Request, _res: Response, next: NextFunction): void => {
        if (!req.user) {
            throw new UnauthorizedError('Not authenticated');
        }

        if (!roles.includes(req.user.role)) {
            throw new ForbiddenError('Insufficient permissions');
        }

        next();
    };
};
