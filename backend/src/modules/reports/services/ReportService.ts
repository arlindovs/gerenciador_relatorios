import path from 'path';
import fs from 'fs/promises';
import { v4 as uuidv4 } from 'uuid';
import archiver from 'archiver';
import { createWriteStream } from 'fs';
import { reportRepository } from '../repositories/ReportRepository';
import { CreateReportDTO, ReportDTO, ReportVersionDTO, ReportDependencyDTO, ReportFileDTO } from '../dtos';
import { env } from '../../../config/env';
import { ValidationError, NotFoundError, ConflictError } from '../../../shared/errors/AppError';
import { auditLog } from '../../../shared/infra/http/middlewares/auditMiddleware';
import { logger } from '../../../shared/utils/logger';
import { fileStorageRepository } from '../../../shared/infra/database/FileStorageRepository';

export class ReportService {
    private uploadDir: string;

    constructor() {
        this.uploadDir = path.resolve(env.UPLOAD_DIR, 'reports');
        this.ensureUploadDir();
    }

    private async ensureUploadDir(): Promise<void> {
        await fs.mkdir(this.uploadDir, { recursive: true });
    }

    async createReport(
        data: CreateReportDTO,
        versionNumber: string,
        changelog: string,
        files: Express.Multer.File[],
        userId: number
    ): Promise<ReportDTO> {
        // Validate exclusive report has client assignments
        if (data.type === 'exclusive' && (!data.clientIds || data.clientIds.length === 0)) {
            throw new ValidationError('Exclusive reports must be assigned to at least one client');
        }

        // Check for duplicate report name with new rules:
        // - Same name allowed if type is different (one global, one exclusive)
        // - For exclusive reports with same name, clients must be different
        const duplicateCheck = await reportRepository.checkDuplicateReport(
            data.name,
            data.type,
            data.clientIds
        );

        if (duplicateCheck.isDuplicate) {
            if (data.type === 'global') {
                throw new ConflictError(`Já existe um relatório global com o nome "${data.name}"`);
            } else {
                const clientList = duplicateCheck.conflictingClients?.join(', ') || '';
                throw new ConflictError(
                    `Já existe um relatório exclusivo com o nome "${data.name}" para o(s) cliente(s): ${clientList}`
                );
            }
        }

        // Validate at least one file
        if (!files || files.length === 0) {
            throw new ValidationError('At least one file is required');
        }

        // Create report in database
        const report = await reportRepository.create(data, userId);

        // Create version and save files
        await this.createVersionWithFiles(report.id, report.name, versionNumber, changelog, files, userId);

        // Log audit
        await auditLog(userId, {
            action: 'CREATE_REPORT',
            entityType: 'report',
            entityId: report.id,
            details: { name: data.name, type: data.type, versionNumber },
        });

        return this.getReportById(report.id);
    }

    async uploadNewVersion(
        reportId: number,
        versionNumber: string,
        changelog: string,
        files: Express.Multer.File[],
        userId: number
    ): Promise<ReportVersionDTO> {
        const report = await reportRepository.findById(reportId);
        if (!report) {
            throw new NotFoundError('Report not found');
        }

        // Validate at least one file
        if (!files || files.length === 0) {
            throw new ValidationError('At least one file is required');
        }

        // Validate version number is greater than the latest version
        const latestVersion = await reportRepository.getLatestVersion(reportId);
        if (latestVersion) {
            // Compare version numbers (works for YYYYMMDD format)
            if (versionNumber <= latestVersion.versionNumber) {
                throw new ConflictError(
                    `A versão "${versionNumber}" deve ser maior que a versão atual "${latestVersion.versionNumber}". ` +
                    `Por favor, use um número de versão superior.`
                );
            }
        }

        const version = await this.createVersionWithFiles(
            reportId,
            report.name,
            versionNumber,
            changelog,
            files,
            userId
        );

        // Log audit
        await auditLog(userId, {
            action: 'UPLOAD_VERSION',
            entityType: 'report_version',
            entityId: version.id,
            details: { reportId, versionNumber, changelog, fileCount: files.length },
        });

        return version;
    }

    private async createVersionWithFiles(
        reportId: number,
        reportName: string,
        versionNumber: string,
        changelog: string,
        files: Express.Multer.File[],
        userId: number
    ): Promise<ReportVersionDTO> {
        // Create version record
        const version = await reportRepository.createVersion(reportId, versionNumber, changelog, userId);

        // Save each file to database
        for (const file of files) {
            const fileType = this.getFileType(file.originalname);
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

            // Register file in report_files table
            await reportRepository.addFile(
                version.id,
                fileType,
                fileName,
                arquivoMeta.id,
                fileSize,
                mimeType
            );
        }

        return version;
    }

    private getFileType(filename: string): 'jrxml' | 'jasper' | 'image' | 'other' {
        const ext = path.extname(filename).toLowerCase();
        switch (ext) {
            case '.jrxml':
                return 'jrxml';
            case '.jasper':
                return 'jasper';
            case '.png':
            case '.jpg':
            case '.jpeg':
            case '.gif':
            case '.bmp':
            case '.svg':
                return 'image';
            default:
                return 'other';
        }
    }

    /**
     * Determines if a file should be considered a source file.
     * Source files include: .jrxml, .btw (BarTender), .lbl and .nlbl (NiceLabel)
     */
    private isSourceFile(file: { fileType: string; fileName: string }): boolean {
        // jrxml files are always source
        if (file.fileType === 'jrxml') {
            return true;
        }
        // Check for label design file extensions (.btw, .lbl, .nlbl)
        const ext = path.extname(file.fileName).toLowerCase();
        return ['.btw', '.lbl', '.nlbl'].includes(ext);
    }

    async getReportById(id: number): Promise<ReportDTO> {
        const report = await reportRepository.findById(id);
        if (!report) {
            throw new NotFoundError('Report not found');
        }
        return report;
    }

    async getAllReports(): Promise<ReportDTO[]> {
        return reportRepository.findAll();
    }

    async getVersions(reportId: number): Promise<ReportVersionDTO[]> {
        const report = await reportRepository.findById(reportId);
        if (!report) {
            throw new NotFoundError('Report not found');
        }
        return reportRepository.getVersionsByReportId(reportId);
    }

    async getLatestVersion(reportId: number): Promise<ReportVersionDTO> {
        const version = await reportRepository.getLatestVersion(reportId);
        if (!version) {
            throw new NotFoundError('No version found for this report');
        }
        return version;
    }

    async getVersionFiles(versionId: number): Promise<ReportFileDTO[]> {
        return reportRepository.getFilesByVersionId(versionId);
    }

    async createDownloadZip(
        reportIds: number[],
        type: 'functional' | 'source'
    ): Promise<string> {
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

        for (const reportId of reportIds) {
            const report = await reportRepository.findById(reportId);
            if (!report) {
                logger.warn(`Report ${reportId} not found, skipping`);
                continue;
            }

            const latestVersion = await reportRepository.getLatestVersion(reportId);
            if (!latestVersion) {
                logger.warn(`No version found for report ${reportId}, skipping`);
                continue;
            }

            const files = latestVersion.files || [];

            logger.info(`Processing report ${report.name} (v${latestVersion.versionNumber}) with ${files.length} files`);

            for (const file of files) {
                const isSource = this.isSourceFile(file);
                const shouldInclude =
                    (type === 'functional' && !isSource) ||
                    (type === 'source' && isSource);

                if (shouldInclude) {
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
        }

        logger.info(`Total files added to ZIP: ${filesAdded}`);

        // Finalize the archive
        await archive.finalize();

        // Wait for output to close
        await closePromise;

        return zipPath;
    }

    // Dependency methods
    async addDependency(
        reportId: number,
        type: 'subreport' | 'image',
        name: string,
        file: Express.Multer.File,
        userId: number
    ): Promise<ReportDependencyDTO> {
        const report = await reportRepository.findById(reportId);
        if (!report) {
            throw new NotFoundError('Report not found');
        }

        const mimeType = file.mimetype || 'application/octet-stream';
        const fileSize = file.size;

        // Save file content to database
        const arquivoMeta = await fileStorageRepository.saveFile(
            file.originalname,
            fileSize,
            mimeType,
            file.buffer
        );

        const dependency = await reportRepository.addDependency(reportId, type, name, arquivoMeta.id);

        await auditLog(userId, {
            action: 'ADD_DEPENDENCY',
            entityType: 'report_dependency',
            entityId: dependency.id,
            details: { reportId, type, name },
        });

        return dependency;
    }

    async getDependencies(reportId: number): Promise<ReportDependencyDTO[]> {
        const report = await reportRepository.findById(reportId);
        if (!report) {
            throw new NotFoundError('Report not found');
        }
        return reportRepository.getDependencies(reportId);
    }

    async updateSupportVisible(
        reportId: number,
        supportVisible: boolean,
        userId: number
    ): Promise<ReportDTO> {
        const report = await reportRepository.findById(reportId);
        if (!report) {
            throw new NotFoundError('Report not found');
        }

        await reportRepository.updateSupportVisible(reportId, supportVisible);

        // Log audit
        await auditLog(userId, {
            action: 'UPDATE_REPORT_VISIBILITY',
            entityType: 'report',
            entityId: reportId,
            details: { supportVisible, previousValue: report.supportVisible },
        });

        return this.getReportById(reportId);
    }

    async updateReport(
        reportId: number,
        data: {
            description?: string;
            type?: 'global' | 'exclusive';
            clientIds?: number[];
        },
        userId: number
    ): Promise<ReportDTO> {
        const report = await reportRepository.findById(reportId);
        if (!report) {
            throw new NotFoundError('Report not found');
        }

        // Validate exclusive report has client assignments
        if (data.type === 'exclusive' && (!data.clientIds || data.clientIds.length === 0)) {
            throw new ValidationError('Exclusive reports must be assigned to at least one client');
        }

        // Update report fields
        await reportRepository.updateReport(reportId, {
            description: data.description,
            type: data.type,
        });

        // Update client assignments if type is exclusive
        if (data.type === 'exclusive' && data.clientIds) {
            await reportRepository.updateClientAssignments(reportId, data.clientIds);
        } else if (data.type === 'global') {
            // Clear client assignments for global reports
            await reportRepository.updateClientAssignments(reportId, []);
        }

        // Log audit
        await auditLog(userId, {
            action: 'UPDATE_REPORT',
            entityType: 'report',
            entityId: reportId,
            details: {
                description: data.description,
                type: data.type,
                clientIds: data.clientIds,
                previousDescription: report.description,
                previousType: report.type,
            },
        });

        return this.getReportById(reportId);
    }

    async updateVersion(
        versionId: number,
        changelog: string,
        userId: number
    ): Promise<ReportVersionDTO> {
        const version = await reportRepository.getVersionById(versionId);
        if (!version) {
            throw new NotFoundError('Version not found');
        }

        await reportRepository.updateVersion(versionId, changelog);

        // Log audit
        await auditLog(userId, {
            action: 'UPDATE_VERSION',
            entityType: 'report_version',
            entityId: versionId,
            details: {
                reportId: version.reportId,
                changelog,
                previousChangelog: version.changelog,
            },
        });

        const updatedVersion = await reportRepository.getVersionById(versionId);
        return updatedVersion!;
    }

    async downloadVersionFile(
        versionId: number,
        type: 'functional' | 'source'
    ): Promise<{ buffer: Buffer; fileName: string; mimeType: string } | null> {
        const version = await reportRepository.getVersionById(versionId);
        if (!version) {
            throw new NotFoundError('Version not found');
        }

        const files = await reportRepository.getFilesByVersionId(versionId);
        if (!files || files.length === 0) {
            throw new NotFoundError('No files found for this version');
        }

        // Find the appropriate file(s) based on type
        const targetFiles = files.filter(file => {
            const isSource = this.isSourceFile(file);
            return (type === 'functional' && !isSource) ||
                (type === 'source' && isSource);
        });

        if (targetFiles.length === 0) {
            throw new NotFoundError(`No ${type} files found for this version`);
        }

        // If only one file, return it directly
        if (targetFiles.length === 1) {
            const file = targetFiles[0];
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
        const zipPath = path.join(this.uploadDir, `version_${versionId}_${type}_${uuidv4()}.zip`);
        const output = createWriteStream(zipPath);
        const archive = archiver('zip', { zlib: { level: 9 } });

        const closePromise = new Promise<void>((resolve, reject) => {
            output.on('close', () => resolve());
            output.on('error', (err) => reject(err));
            archive.on('error', (err) => reject(err));
        });

        archive.pipe(output);

        for (const file of targetFiles) {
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
            fileName: `version_${version.versionNumber}_${type}.zip`,
            mimeType: 'application/zip'
        };
    }

    async deleteVersion(
        versionId: number,
        userId: number
    ): Promise<void> {
        const version = await reportRepository.getVersionById(versionId);
        if (!version) {
            throw new NotFoundError('Version not found');
        }

        // Delete from repository (gets arquivoIds for cleanup)
        const { arquivoIds } = await reportRepository.deleteVersion(versionId);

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
            action: 'DELETE_VERSION',
            entityType: 'report_version',
            entityId: versionId,
            details: {
                reportId: version.reportId,
                versionNumber: version.versionNumber,
                filesDeleted: arquivoIds.length,
            },
        });
    }

    async updateValidationStatus(
        versionId: number,
        status: 'pending' | 'approved',
        userId: number
    ): Promise<ReportVersionDTO> {
        const version = await reportRepository.getVersionById(versionId);
        if (!version) {
            throw new NotFoundError('Version not found');
        }

        await reportRepository.updateValidationStatus(
            versionId,
            status,
            status === 'approved' ? userId : null
        );

        // Log audit
        await auditLog(userId, {
            action: 'UPDATE_VALIDATION_STATUS',
            entityType: 'report_version',
            entityId: versionId,
            details: {
                reportId: version.reportId,
                versionNumber: version.versionNumber,
                status,
                previousStatus: version.validationStatus,
            },
        });

        const updatedVersion = await reportRepository.getVersionById(versionId);
        return updatedVersion!;
    }

    async replaceVersionFiles(
        versionId: number,
        files: Express.Multer.File[],
        userId: number
    ): Promise<ReportVersionDTO> {
        const version = await reportRepository.getVersionById(versionId);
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
        const { arquivoIds } = await reportRepository.deleteVersionFiles(versionId);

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
            const fileType = this.getFileType(file.originalname);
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

            // Register file in report_files table
            await reportRepository.addFile(
                versionId,
                fileType,
                fileName,
                arquivoMeta.id,
                fileSize,
                mimeType
            );
        }

        // Log audit
        await auditLog(userId, {
            action: 'REPLACE_VERSION_FILES',
            entityType: 'report_version',
            entityId: versionId,
            details: {
                reportId: version.reportId,
                versionNumber: version.versionNumber,
                filesReplaced: arquivoIds.length,
                newFileCount: files.length,
            },
        });

        const updatedVersion = await reportRepository.getVersionById(versionId);
        return updatedVersion!;
    }
}

export const reportService = new ReportService();
