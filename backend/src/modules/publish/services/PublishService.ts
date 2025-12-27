import crypto from 'crypto';
import archiver from 'archiver';
import { Readable } from 'stream';
import { reportRepository } from '../../reports/repositories/ReportRepository';
import { applicationRepository } from '../../applications/repositories/ApplicationRepository';
import { fileStorageRepository } from '../../../shared/infra/database/FileStorageRepository';
import { FtpService } from '../../../shared/utils/FtpService';
import { logger } from '../../../shared/utils/logger';
import { auditLog } from '../../../shared/infra/http/middlewares/auditMiddleware';
import { ValidationError } from '../../../shared/errors/AppError';
import type { PublishRequestDTO, PublishResultDTO } from '../dtos';

export class PublishService {

    async publish(data: PublishRequestDTO, userId: number): Promise<PublishResultDTO> {
        const { reportIds, applicationIds, versionIds, clientKeys, description } = data;

        logger.info(`Starting publish for reports: ${reportIds?.join(', ') || 'none'}, applications: ${applicationIds?.join(', ') || 'none'}`);

        // Collect all files to publish
        const filesToPublish: Array<{ fileName: string; buffer: Buffer; type: 'relatorio' | 'aplicacao' }> = [];

        // Process reports
        if (reportIds && reportIds.length > 0) {
            for (const reportId of reportIds) {
                const report = await reportRepository.findById(reportId);
                if (!report) {
                    logger.warn(`Report ${reportId} not found, skipping`);
                    continue;
                }

                // Get the version to publish
                let version;
                if (versionIds && versionIds.length > 0) {
                    // Find specific version for this report
                    const versions = await reportRepository.getVersionsByReportId(reportId);
                    version = versions.find(v => versionIds.includes(v.id));
                }

                if (!version) {
                    // Use latest version
                    version = await reportRepository.getLatestVersion(reportId);
                }

                if (!version) {
                    logger.warn(`No version found for report ${reportId}, skipping`);
                    continue;
                }

                // Check if version is pending validation - cannot publish pending versions
                if (version.validationStatus === 'pending') {
                    throw new ValidationError(
                        `Não é possível publicar o relatório "${report.name}" (v${version.versionNumber}). ` +
                        `A versão está pendente de validação. Aprove a versão antes de publicar.`
                    );
                }

                const files = version.files || [];

                // Include functional files (everything except jrxml - same as download functional)
                for (const file of files) {
                    if (file.fileType !== 'jrxml' && file.arquivoId) {
                        const fileBuffer = await fileStorageRepository.getFileContent(file.arquivoId);
                        if (fileBuffer) {
                            filesToPublish.push({
                                fileName: file.fileName,
                                buffer: fileBuffer,
                                type: 'relatorio'
                            });
                            logger.info(`Added report file for publish: ${file.fileName}`);
                        }
                    }
                }
            }
        }

        // Process applications
        if (applicationIds && applicationIds.length > 0) {
            for (const applicationId of applicationIds) {
                const application = await applicationRepository.findById(applicationId);
                if (!application) {
                    logger.warn(`Application ${applicationId} not found, skipping`);
                    continue;
                }

                // Get the latest version
                const version = await applicationRepository.getLatestVersion(applicationId);

                if (!version) {
                    logger.warn(`No version found for application ${applicationId}, skipping`);
                    continue;
                }

                // Check if version is pending validation - cannot publish pending versions
                if (version.validationStatus === 'pending') {
                    throw new ValidationError(
                        `Não é possível publicar a aplicação "${application.name}" (v${version.versionNumber}). ` +
                        `A versão está pendente de validação. Aprove a versão antes de publicar.`
                    );
                }

                const files = await applicationRepository.getFilesByVersionId(version.id);

                // Include all files from the application
                for (const file of files) {
                    if (file.arquivoId) {
                        const fileBuffer = await fileStorageRepository.getFileContent(file.arquivoId);
                        if (fileBuffer) {
                            filesToPublish.push({
                                fileName: file.fileName,
                                buffer: fileBuffer,
                                type: 'aplicacao'
                            });
                            logger.info(`Added application file for publish: ${file.fileName}`);
                        }
                    }
                }
            }
        }

        if (filesToPublish.length === 0) {
            throw new Error('Nenhum arquivo encontrado para publicar');
        }

        // Generate update.filetodoupdate content - distinguish between reports and applications
        const fileListContent = filesToPublish
            .map(f => {
                if (f.type === 'aplicacao') {
                    return `descricao:Arquivo Lib;arquivo:${f.fileName};caminho:;tipo:jar`;
                }
                return `descricao:Arquivo de Relatório;arquivo:${f.fileName};caminho:;tipo:relatorio`;
            })
            .join('\r\n');

        // Create ZIP buffer
        const zipBuffer = await this.createZipBuffer(filesToPublish, fileListContent);

        // Generate filename and hash
        const timestamp = Date.now();
        const fileName = `mastersysupdate_${timestamp}.zip`;
        const hashCode = crypto.createHash('md5').update(zipBuffer).digest('hex');

        // Generate updates.server entry
        const now = new Date();
        const dateStr = this.formatDate(now);
        const keysStr = clientKeys.join(',');
        const descriptionStr = description || 'Atualização';

        const updateEntry = `descricao:${descriptionStr};data:${dateStr};chave:${keysStr};arquivo zip:${fileName};classe:normal;hashCode:${hashCode}`;

        // Upload to FTP
        const ftpService = new FtpService();
        try {
            await ftpService.connect();

            // Upload ZIP file
            await ftpService.uploadFile(zipBuffer, fileName);

            // Update updates.server
            await ftpService.appendToUpdatesServer(updateEntry);

            ftpService.disconnect();
        } catch (error) {
            ftpService.disconnect();
            throw error;
        }

        // Audit log
        await auditLog(
            userId,
            {
                action: 'PUBLISH',
                entityType: 'publish',
                details: {
                    reportIds,
                    applicationIds,
                    clientKeys,
                    fileName,
                    hashCode,
                    filesCount: filesToPublish.length
                }
            }
        );

        const result: PublishResultDTO = {
            success: true,
            fileName,
            hashCode,
            publishedAt: now,
            clientKeys,
            filesPublished: filesToPublish.map(f => f.fileName)
        };

        logger.info(`Publish completed: ${fileName} with ${filesToPublish.length} files`);

        return result;
    }

    private async createZipBuffer(
        files: Array<{ fileName: string; buffer: Buffer }>,
        fileListContent: string
    ): Promise<Buffer> {
        return new Promise((resolve, reject) => {
            const chunks: Buffer[] = [];
            const archive = archiver('zip', { zlib: { level: 9 } });

            archive.on('data', (chunk: Buffer) => chunks.push(chunk));
            archive.on('end', () => resolve(Buffer.concat(chunks)));
            archive.on('error', (err) => reject(err));

            // Add all files
            for (const file of files) {
                archive.append(file.buffer, { name: file.fileName });
            }

            // Add update.filetodoupdate
            archive.append(Buffer.from(fileListContent, 'utf-8'), { name: 'update.filetodoupdate' });

            archive.finalize();
        });
    }

    private formatDate(date: Date): string {
        const pad = (n: number) => n.toString().padStart(2, '0');

        const day = pad(date.getDate());
        const month = pad(date.getMonth() + 1);
        const year = date.getFullYear();
        const hours = pad(date.getHours());
        const minutes = pad(date.getMinutes());
        const seconds = pad(date.getSeconds());

        return `${day}/${month}/${year}/${hours}/${minutes}/${seconds}`;
    }
}

export const publishService = new PublishService();
