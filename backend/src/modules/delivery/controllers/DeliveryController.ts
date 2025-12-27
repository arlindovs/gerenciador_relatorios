import { Request, Response, NextFunction } from 'express';
import fs from 'fs/promises';
import path from 'path';
import { deploymentRepository } from '../../deployments/repositories/DeploymentRepository';
import { reportRepository } from '../../reports/repositories/ReportRepository';
import { clientRepository } from '../../clients/repositories/ClientRepository';
import { NotFoundError, UnauthorizedError } from '../../../shared/errors/AppError';
import { logger } from '../../../shared/utils/logger';
import { fileStorageRepository } from '../../../shared/infra/database/FileStorageRepository';

/**
 * Delivery Controller
 * 
 * Public API for client ERPs to download reports
 * Implements fallback logic:
 * 1. Client-specific deployment
 * 2. Global deployment
 * 3. 404 Not Found
 */
export class DeliveryController {
    /**
     * GET /api/report/:reportName
     * Download the .jasper file for a report
     */
    async downloadReport(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { reportName } = req.params;
            const clientKey = req.headers['x-client-key'] as string;

            if (!clientKey) {
                throw new UnauthorizedError('X-Client-Key header is required');
            }

            // Validate client exists and is active
            const client = await clientRepository.findByKey(clientKey);
            if (!client || !client.isActive) {
                throw new UnauthorizedError('Invalid or inactive client key');
            }

            // Find report
            const report = await reportRepository.findByName(reportName);
            if (!report) {
                throw new NotFoundError(`Report "${reportName}" not found`);
            }

            // FALLBACK LOGIC: Check client-specific deployment first
            const clientDeployment = await deploymentRepository.findByClientAndReport(client.id, report.id);

            let versionId: number | null = null;

            if (clientDeployment) {
                // Client has specific version deployed
                versionId = clientDeployment.versionId;
                logger.info(`Delivering client-specific version for ${reportName} to ${clientKey}`);
            } else {
                // Check global deployment
                const globalDeployment = await deploymentRepository.findGlobalByReport(report.id);

                if (globalDeployment) {
                    versionId = globalDeployment.versionId;
                    logger.info(`Delivering global version for ${reportName} to ${clientKey}`);
                }
            }

            if (!versionId) {
                throw new NotFoundError(`No active version found for report "${reportName}"`);
            }

            // Get version details
            const version = await reportRepository.getVersionById(versionId);
            if (!version) {
                throw new NotFoundError('Version not found');
            }

            // Get files from version (use new report_files table)
            const files = await reportRepository.getFilesByVersionId(versionId);

            // Prefer .jasper file
            let fileToSend = files.find(f => f.fileType === 'jasper');
            if (!fileToSend) {
                throw new NotFoundError('No report file available');
            }

            // Read file from database
            if (!fileToSend.arquivoId) {
                throw new NotFoundError('Report file not found in database');
            }

            const fileContent = await fileStorageRepository.getFileContent(fileToSend.arquivoId);
            if (!fileContent) {
                throw new NotFoundError('Report file content not found');
            }

            res.setHeader('Content-Type', fileToSend.mimeType || 'application/octet-stream');
            res.setHeader('Content-Disposition', `attachment; filename="${fileToSend.fileName}"`);
            res.setHeader('X-Report-Version', version.versionNumber.toString());

            res.send(fileContent);
        } catch (error) {
            next(error);
        }
    }

    /**
     * GET /api/report/:reportName/source
     * Download the .jrxml source file
     */
    async downloadSource(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { reportName } = req.params;
            const clientKey = req.headers['x-client-key'] as string;

            if (!clientKey) {
                throw new UnauthorizedError('X-Client-Key header is required');
            }

            const client = await clientRepository.findByKey(clientKey);
            if (!client || !client.isActive) {
                throw new UnauthorizedError('Invalid or inactive client key');
            }

            const report = await reportRepository.findByName(reportName);
            if (!report) {
                throw new NotFoundError(`Report "${reportName}" not found`);
            }

            // Same fallback logic
            const clientDeployment = await deploymentRepository.findByClientAndReport(client.id, report.id);
            let versionId: number | null = clientDeployment?.versionId || null;

            if (!versionId) {
                const globalDeployment = await deploymentRepository.findGlobalByReport(report.id);
                versionId = globalDeployment?.versionId || null;
            }

            if (!versionId) {
                throw new NotFoundError(`No active version found for report "${reportName}"`);
            }

            const version = await reportRepository.getVersionById(versionId);
            if (!version) {
                throw new NotFoundError('Version not found');
            }

            // Get jrxml file from version files
            const files = await reportRepository.getFilesByVersionId(versionId);
            const jrxmlFile = files.find(f => f.fileType === 'jrxml');

            if (!jrxmlFile || !jrxmlFile.arquivoId) {
                throw new NotFoundError('Source file not found');
            }

            const fileContent = await fileStorageRepository.getFileContent(jrxmlFile.arquivoId);
            if (!fileContent) {
                throw new NotFoundError('Source file content not found');
            }

            res.setHeader('Content-Type', 'application/xml');
            res.setHeader('Content-Disposition', `attachment; filename="${reportName}.jrxml"`);
            res.setHeader('X-Report-Version', version.versionNumber.toString());

            res.send(fileContent);
        } catch (error) {
            next(error);
        }
    }

    /**
     * GET /api/report/:reportName/dependencies
     * Get list of dependencies for resolving SUBREPORT_DIR
     */
    async getDependencies(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { reportName } = req.params;
            const clientKey = req.headers['x-client-key'] as string;

            if (!clientKey) {
                throw new UnauthorizedError('X-Client-Key header is required');
            }

            const client = await clientRepository.findByKey(clientKey);
            if (!client || !client.isActive) {
                throw new UnauthorizedError('Invalid or inactive client key');
            }

            const report = await reportRepository.findByName(reportName);
            if (!report) {
                throw new NotFoundError(`Report "${reportName}" not found`);
            }

            const dependencies = await reportRepository.getDependencies(report.id);

            res.json({
                success: true,
                data: dependencies.map(dep => ({
                    name: dep.dependencyName,
                    type: dep.dependencyType,
                    downloadUrl: `/api/report/${reportName}/dependency/${dep.dependencyName}`,
                })),
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * GET /api/report/:reportName/dependency/:depName
     * Download a specific dependency file
     */
    async downloadDependency(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { reportName, depName } = req.params;
            const clientKey = req.headers['x-client-key'] as string;

            if (!clientKey) {
                throw new UnauthorizedError('X-Client-Key header is required');
            }

            const client = await clientRepository.findByKey(clientKey);
            if (!client || !client.isActive) {
                throw new UnauthorizedError('Invalid or inactive client key');
            }

            const report = await reportRepository.findByName(reportName);
            if (!report) {
                throw new NotFoundError(`Report "${reportName}" not found`);
            }

            const dependencies = await reportRepository.getDependencies(report.id);
            const dep = dependencies.find(d => d.dependencyName === depName);

            if (!dep) {
                throw new NotFoundError(`Dependency "${depName}" not found`);
            }

            if (!dep.arquivoId) {
                throw new NotFoundError('Dependency file not found in database');
            }

            const fileContent = await fileStorageRepository.getFileContent(dep.arquivoId);
            if (!fileContent) {
                throw new NotFoundError('Dependency file content not found');
            }

            res.setHeader('Content-Type', 'application/octet-stream');
            res.setHeader('Content-Disposition', `attachment; filename="${depName}"`);

            res.send(fileContent);
        } catch (error) {
            next(error);
        }
    }
}

export const deliveryController = new DeliveryController();
