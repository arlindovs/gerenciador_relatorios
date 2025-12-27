import path from 'path';
import fs from 'fs/promises';
import { v4 as uuidv4 } from 'uuid';
import archiver from 'archiver';
import { createWriteStream } from 'fs';
import { applicationRepository } from '../repositories/ApplicationRepository';
import { CreateApplicationDTO, ApplicationDTO, ApplicationVersionDTO, ApplicationFileDTO } from '../dtos';
import { env } from '../../../config/env';
import { ValidationError, NotFoundError, ConflictError } from '../../../shared/errors/AppError';
import { auditLog } from '../../../shared/infra/http/middlewares/auditMiddleware';
import { logger } from '../../../shared/utils/logger';
import { fileStorageRepository } from '../../../shared/infra/database/FileStorageRepository';

export class ApplicationService {
    private uploadDir: string;

    constructor() {
        this.uploadDir = path.resolve(env.UPLOAD_DIR, 'applications');
        this.ensureUploadDir();
    }

    private async ensureUploadDir(): Promise<void> {
        await fs.mkdir(this.uploadDir, { recursive: true });
    }

    async createApplication(
        data: CreateApplicationDTO,
        versionNumber: string,
        changelog: string,
        files: Express.Multer.File[],
        userId: number
    ): Promise<ApplicationDTO> {
        // Check for duplicate application name
        const existing = await applicationRepository.findByName(data.name);
        if (existing) {
            throw new ConflictError(`Já existe uma aplicação com o nome "${data.name}"`);
        }

        // Validate at least one file
        if (!files || files.length === 0) {
            throw new ValidationError('At least one file is required');
        }

        // Debug: Log all parameters
        logger.info('Creating application with data:', {
            name: data.name,
            description: data.description,
            supportVisible: data.supportVisible,
            userId: userId,
            versionNumber: versionNumber,
            changelog: changelog,
            filesCount: files?.length
        });

        // Create application in database
        const application = await applicationRepository.create(data, userId);

        // Create version and save files
        await this.createVersionWithFiles(application.id, versionNumber, changelog, files, userId);

        // Log audit
        await auditLog(userId, {
            action: 'CREATE_APPLICATION',
            entityType: 'application',
            entityId: application.id,
            details: { name: data.name, versionNumber },
        });

        return this.getApplicationById(application.id);
    }

    async uploadNewVersion(
        applicationId: number,
        versionNumber: string,
        changelog: string,
        files: Express.Multer.File[],
        userId: number
    ): Promise<ApplicationVersionDTO> {
        const application = await applicationRepository.findById(applicationId);
        if (!application) {
            throw new NotFoundError('Application not found');
        }

        // Validate at least one file
        if (!files || files.length === 0) {
            throw new ValidationError('At least one file is required');
        }

        // Validate version number is greater than the latest version
        const latestVersion = await applicationRepository.getLatestVersion(applicationId);
        if (latestVersion) {
            if (versionNumber <= latestVersion.versionNumber) {
                throw new ConflictError(
                    `A versão "${versionNumber}" deve ser maior que a versão atual "${latestVersion.versionNumber}". ` +
                    `Por favor, use um número de versão superior.`
                );
            }
        }

        const version = await this.createVersionWithFiles(
            applicationId,
            versionNumber,
            changelog,
            files,
            userId
        );

        // Log audit
        await auditLog(userId, {
            action: 'UPLOAD_APPLICATION_VERSION',
            entityType: 'application_version',
            entityId: version.id,
            details: { applicationId, versionNumber, changelog, fileCount: files.length },
        });

        return version;
    }

    private async createVersionWithFiles(
        applicationId: number,
        versionNumber: string,
        changelog: string,
        files: Express.Multer.File[],
        userId: number
    ): Promise<ApplicationVersionDTO> {
        // Create version record
        const version = await applicationRepository.createVersion(applicationId, versionNumber, changelog, userId);

        // Save each file to database
        for (const file of files) {
            const fileName = file.originalname;
            const mimeType = file.mimetype || 'application/octet-stream';
            const fileSize = file.size;

            // Save file content to database
            const arquivoMeta = await fileStorageRepository.saveFile(
                fileName,
                fileSize,
                mimeType,
                file.buffer
            );

            // Register file in application_files table
            await applicationRepository.addFile(
                version.id,
                fileName,
                arquivoMeta.id,
                fileSize,
                mimeType
            );
        }

        return version;
    }

    async getApplicationById(id: number): Promise<ApplicationDTO> {
        const application = await applicationRepository.findById(id);
        if (!application) {
            throw new NotFoundError('Application not found');
        }
        return application;
    }

    async getAllApplications(): Promise<ApplicationDTO[]> {
        return applicationRepository.findAll();
    }

    async getVersions(applicationId: number): Promise<ApplicationVersionDTO[]> {
        const application = await applicationRepository.findById(applicationId);
        if (!application) {
            throw new NotFoundError('Application not found');
        }
        return applicationRepository.getVersionsByApplicationId(applicationId);
    }

    async getLatestVersion(applicationId: number): Promise<ApplicationVersionDTO> {
        const version = await applicationRepository.getLatestVersion(applicationId);
        if (!version) {
            throw new NotFoundError('No version found for this application');
        }
        return version;
    }

    async getVersionFiles(versionId: number): Promise<ApplicationFileDTO[]> {
        return applicationRepository.getFilesByVersionId(versionId);
    }

    async createDownloadZip(applicationIds: number[]): Promise<string> {
        const zipPath = path.join(this.uploadDir, `download_${uuidv4()}.zip`);
        const output = createWriteStream(zipPath);
        const archive = archiver('zip', { zlib: { level: 9 } });

        // Create promise to wait for output to close
        const closePromise = new Promise<void>((resolve, reject) => {
            output.on('close', () => resolve());
            output.on('error', (err) => reject(err));
            archive.on('error', (err) => reject(err));
        });

        archive.pipe(output);

        let filesAdded = 0;

        for (const applicationId of applicationIds) {
            const application = await applicationRepository.findById(applicationId);
            if (!application) {
                logger.warn(`Application ${applicationId} not found, skipping`);
                continue;
            }

            const latestVersion = await applicationRepository.getLatestVersion(applicationId);
            if (!latestVersion) {
                logger.warn(`No version found for application ${applicationId}, skipping`);
                continue;
            }

            const files = await applicationRepository.getFilesByVersionId(latestVersion.id);

            logger.info(`Processing application ${application.name} (v${latestVersion.versionNumber}) with ${files.length} files`);

            for (const file of files) {
                try {
                    let fileBuffer: Buffer | null = null;

                    // Read from database storage
                    if (file.arquivoId) {
                        fileBuffer = await fileStorageRepository.getFileContent(file.arquivoId);
                    }

                    if (fileBuffer) {
                        archive.append(fileBuffer, { name: file.fileName });
                        filesAdded++;
                        logger.info(`Added file: ${file.fileName}`);
                    } else {
                        logger.warn(`File content not found for: ${file.fileName}`);
                    }
                } catch (err) {
                    logger.warn(`Error reading file ${file.fileName}: ${err}`);
                }
            }
        }

        logger.info(`Total files added to ZIP: ${filesAdded}`);

        // Finalize the archive
        await archive.finalize();

        // Wait for output to close
        await closePromise;

        return zipPath;
    }

    async downloadVersionFile(
        versionId: number
    ): Promise<{ buffer: Buffer; fileName: string; mimeType: string } | null> {
        const version = await applicationRepository.getVersionById(versionId);
        if (!version) {
            throw new NotFoundError('Version not found');
        }

        const files = await applicationRepository.getFilesByVersionId(versionId);
        if (!files || files.length === 0) {
            throw new NotFoundError('No files found for this version');
        }

        // If only one file, return it directly
        if (files.length === 1) {
            const file = files[0];
            if (!file.arquivoId) {
                throw new NotFoundError('File content not found in database');
            }

            const fileBuffer = await fileStorageRepository.getFileContent(file.arquivoId);
            if (!fileBuffer) {
                throw new NotFoundError('File content not found');
            }

            return {
                buffer: fileBuffer,
                fileName: file.fileName,
                mimeType: file.mimeType || 'application/octet-stream'
            };
        }

        // Multiple files - create a ZIP
        const zipPath = path.join(this.uploadDir, `version_${versionId}_${uuidv4()}.zip`);
        const output = createWriteStream(zipPath);
        const archive = archiver('zip', { zlib: { level: 9 } });

        const closePromise = new Promise<void>((resolve, reject) => {
            output.on('close', () => resolve());
            output.on('error', (err) => reject(err));
            archive.on('error', (err) => reject(err));
        });

        archive.pipe(output);

        for (const file of files) {
            if (file.arquivoId) {
                const fileBuffer = await fileStorageRepository.getFileContent(file.arquivoId);
                if (fileBuffer) {
                    archive.append(fileBuffer, { name: file.fileName });
                }
            }
        }

        await archive.finalize();
        await closePromise;

        // Read the ZIP file
        const zipBuffer = await fs.readFile(zipPath);

        // Clean up temp file
        try {
            await fs.unlink(zipPath);
        } catch {
            // Ignore cleanup errors
        }

        return {
            buffer: zipBuffer,
            fileName: `version_${version.versionNumber}.zip`,
            mimeType: 'application/zip'
        };
    }

    async updateSupportVisible(
        applicationId: number,
        supportVisible: boolean,
        userId: number
    ): Promise<ApplicationDTO> {
        const application = await applicationRepository.findById(applicationId);
        if (!application) {
            throw new NotFoundError('Application not found');
        }

        await applicationRepository.updateSupportVisible(applicationId, supportVisible);

        // Log audit
        await auditLog(userId, {
            action: 'UPDATE_APPLICATION_VISIBILITY',
            entityType: 'application',
            entityId: applicationId,
            details: { supportVisible, previousValue: application.supportVisible },
        });

        return this.getApplicationById(applicationId);
    }

    async updateApplication(
        applicationId: number,
        data: { description?: string },
        userId: number
    ): Promise<ApplicationDTO> {
        const application = await applicationRepository.findById(applicationId);
        if (!application) {
            throw new NotFoundError('Application not found');
        }

        await applicationRepository.updateApplication(applicationId, data);

        // Log audit
        await auditLog(userId, {
            action: 'UPDATE_APPLICATION',
            entityType: 'application',
            entityId: applicationId,
            details: {
                description: data.description,
                previousDescription: application.description,
            },
        });

        return this.getApplicationById(applicationId);
    }

    async updateVersion(
        versionId: number,
        changelog: string,
        userId: number
    ): Promise<ApplicationVersionDTO> {
        const version = await applicationRepository.getVersionById(versionId);
        if (!version) {
            throw new NotFoundError('Version not found');
        }

        await applicationRepository.updateVersion(versionId, changelog);

        // Log audit
        await auditLog(userId, {
            action: 'UPDATE_APPLICATION_VERSION',
            entityType: 'application_version',
            entityId: versionId,
            details: {
                applicationId: version.applicationId,
                changelog,
                previousChangelog: version.changelog,
            },
        });

        const updatedVersion = await applicationRepository.getVersionById(versionId);
        return updatedVersion!;
    }

    async deleteVersion(
        versionId: number,
        userId: number
    ): Promise<void> {
        const version = await applicationRepository.getVersionById(versionId);
        if (!version) {
            throw new NotFoundError('Version not found');
        }

        // Delete from repository (gets arquivoIds for cleanup)
        const { arquivoIds } = await applicationRepository.deleteVersion(versionId);

        // Delete file data from storage
        for (const arquivoId of arquivoIds) {
            try {
                await fileStorageRepository.deleteFile(arquivoId);
            } catch (err) {
                logger.warn(`Failed to delete file data for arquivoId ${arquivoId}: ${err}`);
            }
        }

        // Log audit
        await auditLog(userId, {
            action: 'DELETE_APPLICATION_VERSION',
            entityType: 'application_version',
            entityId: versionId,
            details: {
                applicationId: version.applicationId,
                versionNumber: version.versionNumber,
                filesDeleted: arquivoIds.length,
            },
        });
    }

    async updateValidationStatus(
        versionId: number,
        status: 'pending' | 'approved',
        userId: number
    ): Promise<ApplicationVersionDTO> {
        const version = await applicationRepository.getVersionById(versionId);
        if (!version) {
            throw new NotFoundError('Version not found');
        }

        await applicationRepository.updateValidationStatus(
            versionId,
            status,
            status === 'approved' ? userId : null
        );

        // Log audit
        await auditLog(userId, {
            action: 'UPDATE_APPLICATION_VALIDATION_STATUS',
            entityType: 'application_version',
            entityId: versionId,
            details: {
                applicationId: version.applicationId,
                versionNumber: version.versionNumber,
                status,
                previousStatus: version.validationStatus,
            },
        });

        const updatedVersion = await applicationRepository.getVersionById(versionId);
        return updatedVersion!;
    }

    async replaceVersionFiles(
        versionId: number,
        files: Express.Multer.File[],
        userId: number
    ): Promise<ApplicationVersionDTO> {
        const version = await applicationRepository.getVersionById(versionId);
        if (!version) {
            throw new NotFoundError('Version not found');
        }

        // Only allow replacement if version is pending
        if (version.validationStatus !== 'pending') {
            throw new ValidationError('Arquivos só podem ser substituídos em versões pendentes de validação');
        }

        // Validate at least one file
        if (!files || files.length === 0) {
            throw new ValidationError('At least one file is required');
        }

        // Delete existing files
        const { arquivoIds } = await applicationRepository.deleteVersionFiles(versionId);

        // Delete file data from storage
        for (const arquivoId of arquivoIds) {
            try {
                await fileStorageRepository.deleteFile(arquivoId);
            } catch (err) {
                logger.warn(`Failed to delete file data for arquivoId ${arquivoId}: ${err}`);
            }
        }

        // Save new files
        for (const file of files) {
            const fileName = file.originalname;
            const mimeType = file.mimetype || 'application/octet-stream';
            const fileSize = file.size;

            // Save file content to database
            const arquivoMeta = await fileStorageRepository.saveFile(
                fileName,
                fileSize,
                mimeType,
                file.buffer
            );

            // Register file in application_files table
            await applicationRepository.addFile(
                versionId,
                fileName,
                arquivoMeta.id,
                fileSize,
                mimeType
            );
        }

        // Log audit
        await auditLog(userId, {
            action: 'REPLACE_APPLICATION_VERSION_FILES',
            entityType: 'application_version',
            entityId: versionId,
            details: {
                applicationId: version.applicationId,
                versionNumber: version.versionNumber,
                filesReplaced: arquivoIds.length,
                newFileCount: files.length,
            },
        });

        const updatedVersion = await applicationRepository.getVersionById(versionId);
        return updatedVersion!;
    }
}

export const applicationService = new ApplicationService();
