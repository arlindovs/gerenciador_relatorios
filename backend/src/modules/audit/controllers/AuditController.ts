import { Request, Response, NextFunction } from 'express';
import { auditRepository, AuditLogDTO } from '../repositories/AuditRepository';
import { ValidationError } from '../../../shared/errors/AppError';

export class AuditController {
    async getLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const {
                userId,
                action,
                entityType,
                entityId,
                startDate,
                endDate,
                limit = '100',
                offset = '0',
            } = req.query;

            const logs = await auditRepository.findAll({
                userId: userId ? parseInt(userId as string, 10) : undefined,
                action: action as string,
                entityType: entityType as string,
                entityId: entityId ? parseInt(entityId as string, 10) : undefined,
                startDate: startDate ? new Date(startDate as string) : undefined,
                endDate: endDate ? new Date(endDate as string) : undefined,
                limit: parseInt(limit as string, 10),
                offset: parseInt(offset as string, 10),
            });

            res.json({
                success: true,
                data: logs,
            });
        } catch (error) {
            next(error);
        }
    }

    async getReportLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const reportId = parseInt(req.params.reportId, 10);
            if (isNaN(reportId)) {
                throw new ValidationError('Invalid report ID');
            }

            const logs = await auditRepository.findByReport(reportId);

            res.json({
                success: true,
                data: logs,
            });
        } catch (error) {
            next(error);
        }
    }

    async getClientLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const clientId = parseInt(req.params.clientId, 10);
            if (isNaN(clientId)) {
                throw new ValidationError('Invalid client ID');
            }

            const logs = await auditRepository.findByClient(clientId);

            res.json({
                success: true,
                data: logs,
            });
        } catch (error) {
            next(error);
        }
    }
}

export const auditController = new AuditController();
