import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { deploymentService } from '../services/DeploymentService';
import { ValidationError } from '../../../shared/errors/AppError';

const createDeploymentSchema = z.object({
    reportId: z.number().int().positive(),
    versionId: z.number().int().positive(),
    clientIds: z.array(z.number().int().positive()).min(1),
    isOverride: z.boolean().optional(),
    forceOverwrite: z.boolean().optional(),
});

const createGlobalDeploymentSchema = z.object({
    reportId: z.number().int().positive(),
    versionId: z.number().int().positive(),
});

const rollbackSchema = z.object({
    clientId: z.number().int().positive(),
    reportId: z.number().int().positive(),
    versionId: z.number().int().positive(),
});

export class DeploymentController {
    async deploy(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const validation = createDeploymentSchema.safeParse(req.body);
            if (!validation.success) {
                throw new ValidationError(validation.error.issues[0].message);
            }

            const { forceOverwrite, ...data } = validation.data;
            const result = await deploymentService.deployToClients(
                data,
                req.user!.userId,
                forceOverwrite
            );

            // If there are conflicts, return them as a warning
            if (result.conflicts.length > 0 && result.deployments.length === 0) {
                res.status(409).json({
                    success: false,
                    message: 'Some clients have override deployments that would be overwritten',
                    data: {
                        conflicts: result.conflicts,
                    },
                });
                return;
            }

            res.status(201).json({
                success: true,
                data: {
                    deployments: result.deployments,
                    conflicts: result.conflicts,
                },
                message: result.conflicts.length > 0
                    ? 'Deployed successfully, but some clients were skipped due to override conflicts'
                    : 'Deployed successfully',
            });
        } catch (error) {
            next(error);
        }
    }

    async deployGlobal(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const validation = createGlobalDeploymentSchema.safeParse(req.body);
            if (!validation.success) {
                throw new ValidationError(validation.error.issues[0].message);
            }

            const deployment = await deploymentService.deployGlobal(
                validation.data,
                req.user!.userId
            );

            res.status(201).json({
                success: true,
                data: deployment,
            });
        } catch (error) {
            next(error);
        }
    }

    async getClientDeployments(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const clientKey = req.params.clientKey;
            if (!clientKey) {
                throw new ValidationError('Client key is required');
            }

            const deployments = await deploymentService.getClientDeployments(clientKey);

            res.json({
                success: true,
                data: deployments,
            });
        } catch (error) {
            next(error);
        }
    }

    async getReportDeployments(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const reportId = parseInt(req.params.reportId, 10);
            if (isNaN(reportId)) {
                throw new ValidationError('Invalid report ID');
            }

            const deployments = await deploymentService.getReportDeployments(reportId);

            res.json({
                success: true,
                data: deployments,
            });
        } catch (error) {
            next(error);
        }
    }

    async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const id = parseInt(req.params.id, 10);
            if (isNaN(id)) {
                throw new ValidationError('Invalid deployment ID');
            }

            await deploymentService.removeDeployment(id, req.user!.userId);

            res.json({
                success: true,
                message: 'Deployment removed successfully',
            });
        } catch (error) {
            next(error);
        }
    }

    async rollback(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const validation = rollbackSchema.safeParse(req.body);
            if (!validation.success) {
                throw new ValidationError(validation.error.issues[0].message);
            }

            const deployment = await deploymentService.rollbackClientDeployment(
                validation.data.clientId,
                validation.data.reportId,
                validation.data.versionId,
                req.user!.userId
            );

            res.json({
                success: true,
                data: deployment,
                message: 'Rollback successful',
            });
        } catch (error) {
            next(error);
        }
    }
}

export const deploymentController = new DeploymentController();
