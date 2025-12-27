import { deploymentRepository } from '../repositories/DeploymentRepository';
import { reportRepository } from '../../reports/repositories/ReportRepository';
import { clientRepository } from '../../clients/repositories/ClientRepository';
import {
    CreateDeploymentDTO,
    CreateGlobalDeploymentDTO,
    DeploymentDTO,
    GlobalDeploymentDTO,
    DeploymentConflict
} from '../dtos';
import { NotFoundError, ValidationError } from '../../../shared/errors/AppError';
import { auditLog } from '../../../shared/infra/http/middlewares/auditMiddleware';

export class DeploymentService {
    /**
     * Deploy a version to specific clients
     * Returns conflicts if trying to overwrite override deployments
     */
    async deployToClients(
        data: CreateDeploymentDTO,
        userId: number,
        forceOverwrite: boolean = false
    ): Promise<{ deployments: DeploymentDTO[]; conflicts: DeploymentConflict[] }> {
        // Validate report and version exist
        const report = await reportRepository.findById(data.reportId);
        if (!report) {
            throw new NotFoundError('Report not found');
        }

        const version = await reportRepository.getVersionById(data.versionId);
        if (!version || version.reportId !== data.reportId) {
            throw new NotFoundError('Version not found or does not belong to this report');
        }

        const deployments: DeploymentDTO[] = [];
        const conflicts: DeploymentConflict[] = [];

        for (const clientId of data.clientIds) {
            // Validate client exists
            const client = await clientRepository.findById(clientId);
            if (!client) {
                throw new NotFoundError(`Client with ID ${clientId} not found`);
            }

            // Check for existing override deployment
            const existing = await deploymentRepository.findByClientAndReport(clientId, data.reportId);

            if (existing?.isOverride && !forceOverwrite && !data.isOverride) {
                // This client has a custom override - warn the user
                conflicts.push({
                    clientId,
                    clientName: client.name,
                    currentVersionId: existing.versionId,
                    currentVersionNumber: existing.versionNumber!,
                    isOverride: true,
                });
                continue;
            }

            // Create/update deployment
            const deployment = await deploymentRepository.createOrUpdate(
                clientId,
                data.reportId,
                data.versionId,
                data.isOverride || false,
                userId
            );

            deployments.push(deployment);

            // Log audit
            await auditLog(userId, {
                action: 'DEPLOY_TO_CLIENT',
                entityType: 'deployment',
                entityId: deployment.id,
                details: {
                    clientId,
                    clientName: client.name,
                    reportId: data.reportId,
                    reportName: report.name,
                    versionId: data.versionId,
                    isOverride: data.isOverride,
                },
            });
        }

        return { deployments, conflicts };
    }

    /**
     * Deploy a version globally (default for all clients without specific deployment)
     */
    async deployGlobal(data: CreateGlobalDeploymentDTO, userId: number): Promise<GlobalDeploymentDTO> {
        // Validate report and version exist
        const report = await reportRepository.findById(data.reportId);
        if (!report) {
            throw new NotFoundError('Report not found');
        }

        if (report.type === 'exclusive') {
            throw new ValidationError('Cannot deploy exclusive reports globally');
        }

        const version = await reportRepository.getVersionById(data.versionId);
        if (!version || version.reportId !== data.reportId) {
            throw new NotFoundError('Version not found or does not belong to this report');
        }

        const deployment = await deploymentRepository.createOrUpdateGlobal(
            data.reportId,
            data.versionId,
            userId
        );

        // Log audit
        await auditLog(userId, {
            action: 'DEPLOY_GLOBAL',
            entityType: 'global_deployment',
            entityId: deployment.id,
            details: {
                reportId: data.reportId,
                reportName: report.name,
                versionId: data.versionId,
                versionNumber: version.versionNumber,
            },
        });

        return deployment;
    }

    /**
     * Get deployments for a specific client
     */
    async getClientDeployments(clientKey: string): Promise<DeploymentDTO[]> {
        return deploymentRepository.findByClientKey(clientKey);
    }

    /**
     * Get all deployments for a report
     */
    async getReportDeployments(reportId: number): Promise<{
        global: GlobalDeploymentDTO | null;
        clients: DeploymentDTO[];
    }> {
        const report = await reportRepository.findById(reportId);
        if (!report) {
            throw new NotFoundError('Report not found');
        }

        const global = await deploymentRepository.findGlobalByReport(reportId);
        const clients = await deploymentRepository.findByReport(reportId);

        return { global, clients };
    }

    /**
     * Remove a specific client deployment
     */
    async removeDeployment(deploymentId: number, userId: number): Promise<void> {
        await deploymentRepository.delete(deploymentId);

        await auditLog(userId, {
            action: 'REMOVE_DEPLOYMENT',
            entityType: 'deployment',
            entityId: deploymentId,
        });
    }

    /**
     * Rollback: Set an older version as active for a client
     */
    async rollbackClientDeployment(
        clientId: number,
        reportId: number,
        versionId: number,
        userId: number
    ): Promise<DeploymentDTO> {
        const result = await this.deployToClients(
            { reportId, versionId, clientIds: [clientId] },
            userId,
            true // force overwrite
        );

        if (result.deployments.length === 0) {
            throw new ValidationError('Failed to rollback deployment');
        }

        await auditLog(userId, {
            action: 'ROLLBACK_DEPLOYMENT',
            entityType: 'deployment',
            entityId: result.deployments[0].id,
            details: { clientId, reportId, versionId },
        });

        return result.deployments[0];
    }
}

export const deploymentService = new DeploymentService();
