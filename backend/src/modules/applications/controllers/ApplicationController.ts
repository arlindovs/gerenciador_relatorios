import { Request, Response, NextFunction } from 'express';
import { applicationService } from '../services/ApplicationService';
import { CreateApplicationDTO } from '../dtos';
import fs from 'fs/promises';

class ApplicationController {
    async create(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = req.user!.userId;
            const files = req.files as Express.Multer.File[];

            // Handle supportVisible - default to true if not provided
            let supportVisible = true;
            if (req.body.supportVisible !== undefined) {
                supportVisible = req.body.supportVisible === 'true' || req.body.supportVisible === true;
            }

            const data: CreateApplicationDTO = {
                name: req.body.name,
                description: req.body.description || undefined,
                supportVisible,
            };

            const versionNumber = req.body.versionNumber;
            const changelog = req.body.changelog;

            const application = await applicationService.createApplication(
                data,
                versionNumber,
                changelog,
                files,
                userId
            );

            res.status(201).json({ success: true, data: application });
        } catch (error) {
            next(error);
        }
    }

    async uploadVersion(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = req.user!.userId;
            const applicationId = parseInt(req.params.id, 10);
            const files = req.files as Express.Multer.File[];
            const { versionNumber, changelog } = req.body;

            const version = await applicationService.uploadNewVersion(
                applicationId,
                versionNumber,
                changelog,
                files,
                userId
            );

            res.status(201).json({ success: true, data: version });
        } catch (error) {
            next(error);
        }
    }

    async download(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { applicationIds } = req.body;

            const zipPath = await applicationService.createDownloadZip(applicationIds);

            res.download(zipPath, `applications_${Date.now()}.zip`, async (err) => {
                // Clean up the temp file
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

    async list(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const applications = await applicationService.getAllApplications();
            res.json({ success: true, data: applications });
        } catch (error) {
            next(error);
        }
    }

    async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const id = parseInt(req.params.id, 10);
            const application = await applicationService.getApplicationById(id);
            res.json({ success: true, data: application });
        } catch (error) {
            next(error);
        }
    }

    async getVersions(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const applicationId = parseInt(req.params.id, 10);
            const versions = await applicationService.getVersions(applicationId);
            res.json({ success: true, data: versions });
        } catch (error) {
            next(error);
        }
    }

    async getVersionFiles(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const versionId = parseInt(req.params.versionId, 10);
            const files = await applicationService.getVersionFiles(versionId);
            res.json({ success: true, data: files });
        } catch (error) {
            next(error);
        }
    }

    async downloadVersion(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const versionId = parseInt(req.params.versionId, 10);

            const result = await applicationService.downloadVersionFile(versionId);

            if (!result) {
                res.status(404).json({ success: false, message: 'No files found' });
                return;
            }

            res.setHeader('Content-Type', result.mimeType);
            res.setHeader('Content-Disposition', `attachment; filename="${result.fileName}"`);
            res.send(result.buffer);
        } catch (error) {
            next(error);
        }
    }

    async updateSupportVisible(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = req.user!.userId;
            const applicationId = parseInt(req.params.id, 10);
            const { supportVisible } = req.body;

            const application = await applicationService.updateSupportVisible(
                applicationId,
                supportVisible,
                userId
            );

            res.json({ success: true, data: application });
        } catch (error) {
            next(error);
        }
    }

    async updateApplication(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = req.user!.userId;
            const applicationId = parseInt(req.params.id, 10);
            const { description } = req.body;

            const application = await applicationService.updateApplication(
                applicationId,
                { description },
                userId
            );

            res.json({ success: true, data: application });
        } catch (error) {
            next(error);
        }
    }

    async updateVersion(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = req.user!.userId;
            const versionId = parseInt(req.params.versionId, 10);
            const { changelog } = req.body;

            const version = await applicationService.updateVersion(versionId, changelog, userId);

            res.json({ success: true, data: version });
        } catch (error) {
            next(error);
        }
    }

    async deleteVersion(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = req.user!.userId;
            const versionId = parseInt(req.params.versionId, 10);

            await applicationService.deleteVersion(versionId, userId);

            res.json({ success: true, message: 'Version deleted' });
        } catch (error) {
            next(error);
        }
    }

    async updateValidationStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = req.user!.userId;
            const versionId = parseInt(req.params.versionId, 10);
            const { status } = req.body;

            const version = await applicationService.updateValidationStatus(versionId, status, userId);

            res.json({ success: true, data: version });
        } catch (error) {
            next(error);
        }
    }

    async replaceVersionFiles(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = req.user!.userId;
            const versionId = parseInt(req.params.versionId, 10);
            const files = req.files as Express.Multer.File[];

            const version = await applicationService.replaceVersionFiles(versionId, files, userId);

            res.json({ success: true, data: version });
        } catch (error) {
            next(error);
        }
    }
}

export const applicationController = new ApplicationController();
