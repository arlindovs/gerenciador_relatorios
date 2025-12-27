import { Request, Response, NextFunction } from 'express';
import { AppError } from '../../../errors/AppError';
import { logger } from '../../../utils/logger';
import { env } from '../../../../config/env';

export const errorHandler = (
    err: Error,
    req: Request,
    res: Response,
    _next: NextFunction
): void => {
    // Log error
    logger.error('Error occurred:', {
        message: err.message,
        stack: env.NODE_ENV === 'development' ? err.stack : undefined,
        path: req.path,
        method: req.method,
    });

    // Handle known operational errors
    if (err instanceof AppError) {
        res.status(err.statusCode).json({
            success: false,
            error: {
                message: err.message,
                ...(env.NODE_ENV === 'development' && { stack: err.stack }),
            },
        });
        return;
    }

    // Handle unknown errors - don't leak stack traces
    res.status(500).json({
        success: false,
        error: {
            message: 'Internal server error',
            ...(env.NODE_ENV === 'development' && {
                originalMessage: err.message,
                stack: err.stack
            }),
        },
    });
};
