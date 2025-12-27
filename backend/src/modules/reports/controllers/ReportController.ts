import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import fs from 'fs/promises';
import { reportService } from '../services/ReportService';
import { ValidationError } from '../../../shared/errors/AppError';

const createReportSchema = z.object({
    name: z.string().min(1, 'Name is required').regex(/^[a-zA-Z0-9._-]+$/, 'Name can only contain letters, numbers, dots, underscores and hyphens'),
    description: z.string().optional(),
    type: z.enum(['global', 'exclusive']),
    supportVisible: z.string().optional().transform(val => val === 'true' || val === undefined ? true : false),
    clientIds: z.array(z.number()).optional(),
    versionNumber: z.string().min(1, 'Version number is required'),
    changelog: z.string().min(1, 'Changelog is required'),
});

const uploadVersionSchema = z.object({
    versionNumber: z.string().min(1, 'Version number is required'),
    changelog: z.string().min(1, 'Changelog is required'),
});

const downloadSchema = z.object({
    reportIds: z.array(z.number()).min(1, 'At least one report ID is required'),
    type: z.enum(['functional', 'source']),
});

const addDependencySchema = z.object({
    type: z.enum(['subreport', 'image']),
    name: z.string().min(1, 'Dependency name is required'),
});

const updateReportSchema = z.object({
    description: z.string().optional(),
    type: z.enum(['global', 'exclusive']).optional(),
    clientIds: z.array(z.number()).optional(),
});

const updateVersionSchema = z.object({
    changelog: z.string().min(1, 'Changelog is required'),
});

export class ReportController {
    async create(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            // Parse JSON fields from form data
            const body = {
                ...req.body,
                clientIds: req.body.clientIds ? JSON.parse(req.body.clientIds) : undefined,
            };

            const validation = createReportSchema.safeParse(body);
            if (!validation.success) {
                throw new ValidationError(validation.error.issues[0].message);
            }

            // Get all uploaded files
            const files = req.files as Express.Multer.File[];
            if (!files || files.length === 0) {
                throw new ValidationError('At least one file is required');
            }

            const report = await reportService.createReport(
                {
                    name: validation.data.name,
                    description: validation.data.description,
                    type: validation.data.type,
                    supportVisible: validation.data.supportVisible,
                    clientIds: validation.data.clientIds,
                },
                validation.data.versionNumber,
                validation.data.changelog,
                files,
                req.user!.userId
            );

            res.status(201).json({
                success: true,
                data: report,
            });
        } catch (error) {
            next(error);
        }
    }

    async uploadVersion(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const reportId = parseInt(req.params.id, 10);
            if (isNaN(reportId)) {
                throw new ValidationError('Invalid report ID');
            }

            const validation = uploadVersionSchema.safeParse(req.body);
            if (!validation.success) {
                throw new ValidationError(validation.error.issues[0].message);
            }

            // Get all uploaded files
            const files = req.files as Express.Multer.File[];
            if (!files || files.length === 0) {
                throw new ValidationError('At least one file is required');
            }

            const version = await reportService.uploadNewVersion(
                reportId,
                validation.data.versionNumber,
                validation.data.changelog,
                files,
                req.user!.userId
            );

            res.status(201).json({
                success: true,
                data: version,
            });
        } catch (error) {
            next(error);
        }
    }

    async list(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const reports = await reportService.getAllReports();

            res.json({
                success: true,
                data: reports,
            });
        } catch (error) {
            next(error);
        }
    }

    async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const reportId = parseInt(req.params.id, 10);
            if (isNaN(reportId)) {
                throw new ValidationError('Invalid report ID');
            }

            const report = await reportService.getReportById(reportId);

            res.json({
                success: true,
                data: report,
            });
        } catch (error) {
            next(error);
        }
    }

    async getVersions(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const reportId = parseInt(req.params.id, 10);
            if (isNaN(reportId)) {
                throw new ValidationError('Invalid report ID');
            }

            const versions = await reportService.getVersions(reportId);

            res.json({
                success: true,
                data: versions,
            });
        } catch (error) {
            next(error);
        }
    }

    async getVersionFiles(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const versionId = parseInt(req.params.versionId, 10);
            if (isNaN(versionId)) {
                throw new ValidationError('Invalid version ID');
            }

            const files = await reportService.getVersionFiles(versionId);

            res.json({
                success: true,
                data: files,
            });
        } catch (error) {
            next(error);
        }
    }

    async download(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const validation = downloadSchema.safeParse(req.body);
            if (!validation.success) {
                throw new ValidationError(validation.error.issues[0].message);
            }

            const zipPath = await reportService.createDownloadZip(
                validation.data.reportIds,
                validation.data.type
            );

            // Send file
            res.download(zipPath, `reports_${validation.data.type}_${Date.now()}.zip`, async (err) => {
                // Clean up temp file after download
                try {
                    await fs.unlink(zipPath);
                } catch {
                    // Ignore cleanup errors
                }
                if (err) {
                    next(err);
                }
            });
        } catch (error) {
            next(error);
        }
    }

    async downloadVersion(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const versionId = parseInt(req.params.versionId, 10);
            if (isNaN(versionId)) {
                throw new ValidationError('Invalid version ID');
            }

            const type = req.params.type as 'functional' | 'source';
            if (!['functional', 'source'].includes(type)) {
                throw new ValidationError('Invalid type. Must be "functional" or "source"');
            }

            const result = await reportService.downloadVersionFile(versionId, type);

            if (!result) {
                throw new ValidationError('No files found for download');
            }

            res.setHeader('Content-Type', result.mimeType);
            res.setHeader('Content-Disposition', `attachment; filename="${result.fileName}"`);
            res.setHeader('Content-Length', result.buffer.length);
            res.send(result.buffer);
        } catch (error) {
            next(error);
        }
    }

    async addDependency(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const reportId = parseInt(req.params.id, 10);
            if (isNaN(reportId)) {
                throw new ValidationError('Invalid report ID');
            }

            const validation = addDependencySchema.safeParse(req.body);
            if (!validation.success) {
                throw new ValidationError(validation.error.issues[0].message);
            }

            const file = req.file;
            if (!file) {
                throw new ValidationError('File is required');
            }

            const dependency = await reportService.addDependency(
                reportId,
                validation.data.type,
                validation.data.name,
                file,
                req.user!.userId
            );

            res.status(201).json({
                success: true,
                data: dependency,
            });
        } catch (error) {
            next(error);
        }
    }

    async getDependencies(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const reportId = parseInt(req.params.id, 10);
            if (isNaN(reportId)) {
                throw new ValidationError('Invalid report ID');
            }

            const dependencies = await reportService.getDependencies(reportId);

            res.json({
                success: true,
                data: dependencies,
            });
        } catch (error) {
            next(error);
        }
    }

    async updateSupportVisible(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const reportId = parseInt(req.params.id, 10);
            if (isNaN(reportId)) {
                throw new ValidationError('Invalid report ID');
            }

            const { supportVisible } = req.body;
            if (typeof supportVisible !== 'boolean') {
                throw new ValidationError('supportVisible must be a boolean');
            }

            const report = await reportService.updateSupportVisible(
                reportId,
                supportVisible,
                req.user!.userId
            );

            res.json({
                success: true,
                data: report,
            });
        } catch (error) {
            next(error);
        }
    }

    async updateReport(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const reportId = parseInt(req.params.id, 10);
            if (isNaN(reportId)) {
                throw new ValidationError('Invalid report ID');
            }

            const validation = updateReportSchema.safeParse(req.body);
            if (!validation.success) {
                throw new ValidationError(validation.error.issues[0].message);
            }

            const report = await reportService.updateReport(
                reportId,
                validation.data,
                req.user!.userId
            );

            res.json({
                success: true,
                data: report,
            });
        } catch (error) {
            next(error);
        }
    }

    async updateVersion(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const versionId = parseInt(req.params.versionId, 10);
            if (isNaN(versionId)) {
                throw new ValidationError('Invalid version ID');
            }

            const validation = updateVersionSchema.safeParse(req.body);
            if (!validation.success) {
                throw new ValidationError(validation.error.issues[0].message);
            }

            const version = await reportService.updateVersion(
                versionId,
                validation.data.changelog,
                req.user!.userId
            );

            res.json({
                success: true,
                data: version,
            });
        } catch (error) {
            next(error);
        }
    }

    async deleteVersion(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const versionId = parseInt(req.params.versionId, 10);
            if (isNaN(versionId)) {
                throw new ValidationError('Invalid version ID');
            }

            await reportService.deleteVersion(
                versionId,
                req.user!.userId
            );

            res.json({
                success: true,
                message: 'Version deleted successfully',
            });
        } catch (error) {
            next(error);
        }
    }

    async updateValidationStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const versionId = parseInt(req.params.versionId, 10);
            if (isNaN(versionId)) {
                throw new ValidationError('Invalid version ID');
            }

            const { status } = req.body;
            if (!['pending', 'approved'].includes(status)) {
                throw new ValidationError('Status must be "pending" or "approved"');
            }

            const version = await reportService.updateValidationStatus(
                versionId,
                status,
                req.user!.userId
            );

            res.json({
                success: true,
                data: version,
            });
        } catch (error) {
            next(error);
        }
    }

    async replaceVersionFiles(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const versionId = parseInt(req.params.versionId, 10);
            if (isNaN(versionId)) {
                throw new ValidationError('Invalid version ID');
            }

            const files = req.files as Express.Multer.File[];
            if (!files || files.length === 0) {
                throw new ValidationError('At least one file is required');
            }

            const version = await reportService.replaceVersionFiles(
                versionId,
                files,
                req.user!.userId
            );

            res.json({
                success: true,
                data: version,
            });
        } catch (error) {
            next(error);
        }
    }
}

export const reportController = new ReportController();
