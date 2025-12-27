import { Client } from 'basic-ftp';
import { env } from '../../config/env';
import { logger } from './logger';
import { Readable, Writable } from 'stream';

export class FtpService {
    private client: Client;

    constructor() {
        this.client = new Client();
        this.client.ftp.verbose = env.NODE_ENV === 'development';
    }

    async connect(): Promise<void> {
        const port = parseInt(env.FTP_COMMERCE_PORT || '21', 10);
        logger.info(`FTP connecting to ${env.FTP_COMMERCE_HOST}:${port}`);
        try {
            await this.client.access({
                host: env.FTP_COMMERCE_HOST || '',
                port: port,
                user: env.FTP_COMMERCE_USER || '',
                password: env.FTP_COMMERCE_PASSWORD || '',
                secure: false,
            });
            logger.info('FTP connected successfully');
        } catch (error) {
            logger.error('FTP connection failed:', error);
            throw error;
        }
    }

    disconnect(): void {
        this.client.close();
        logger.info('FTP disconnected');
    }

    async uploadFile(buffer: Buffer, remoteFileName: string): Promise<void> {
        const remotePath = `${env.FTP_COMMERCE_PATH || ''}/${remoteFileName}`;
        try {
            const stream = Readable.from(buffer);
            await this.client.uploadFrom(stream, remotePath);
            logger.info(`File uploaded: ${remotePath}`);
        } catch (error) {
            logger.error(`FTP upload failed for ${remotePath}:`, error);
            throw error;
        }
    }

    async downloadFile(remoteFileName: string): Promise<Buffer> {
        const remotePath = `${env.FTP_COMMERCE_PATH || ''}/${remoteFileName}`;
        const chunks: Buffer[] = [];

        try {
            const writableStream = new Writable({
                write(chunk: Buffer, _encoding: BufferEncoding, callback: () => void) {
                    chunks.push(chunk);
                    callback();
                }
            });

            await this.client.downloadTo(writableStream, remotePath);
            return Buffer.concat(chunks);
        } catch (error) {
            logger.error(`FTP download failed for ${remotePath}:`, error);
            throw error;
        }
    }

    async appendToUpdatesServer(entry: string): Promise<void> {
        const remotePath = `${env.FTP_COMMERCE_PATH || ''}/updates.server`;
        try {
            // Download current content
            let currentContent = '';
            try {
                const buffer = await this.downloadFile('updates.server');
                currentContent = buffer.toString('latin1');
            } catch {
                // File might not exist yet
                logger.warn('updates.server not found, creating new file');
            }

            // Prepend new entry (newest first)
            const newContent = entry + '\r\n' + currentContent;

            // Upload updated content with Latin-1 encoding (legacy system compatibility)
            const stream = Readable.from(Buffer.from(newContent, 'latin1'));
            await this.client.uploadFrom(stream, remotePath);

            logger.info('updates.server updated successfully');
        } catch (error) {
            logger.error('Failed to update updates.server:', error);
            throw error;
        }
    }
}

export const ftpService = new FtpService();
