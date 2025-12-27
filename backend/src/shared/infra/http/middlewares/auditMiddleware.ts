import { Request, Response, NextFunction } from 'express';
import { db } from '../../database/db';
import type { AuthPayload } from './authMiddleware';

interface AuditLogData {
    action: string;
    entityType: string;
    entityId?: number;
    details?: Record<string, unknown>;
}

export const auditLog = async (
    userId: number | undefined,
    data: AuditLogData,
    ipAddress?: string
): Promise<void> => {
    await db.query(
        `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
     VALUES (?, ?, ?, ?, ?, ?)`,
        [
            userId || null,
            data.action,
            data.entityType,
            data.entityId || null,
            data.details ? JSON.stringify(data.details) : null,
            ipAddress || null,
        ]
    );
};

export const auditMiddleware = (action: string, entityType: string) => {
    return (req: Request, res: Response, next: NextFunction): void => {
        // Store original json method
        const originalJson = res.json.bind(res);

        // Override json method to capture response
        res.json = (body: unknown) => {
            // Only log successful operations
            if (res.statusCode >= 200 && res.statusCode < 300) {
                const user = req.user as AuthPayload | undefined;
                const entityId = (body as { data?: { id?: number } })?.data?.id;

                auditLog(user?.userId, {
                    action,
                    entityType,
                    entityId,
                    details: {
                        method: req.method,
                        path: req.path,
                        body: req.body,
                    },
                }, req.ip);
            }

            return originalJson(body);
        };

        next();
    };
};
