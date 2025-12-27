import { db } from './db';
import { ArquivoMetaDTO } from '../../../modules/reports/dtos';
import { ResultSetHeader } from 'mysql2';

interface ArquivoMetaRow {
    id: number;
    file_name: string;
    file_size: number;
    mime_type: string;
    uploaded_at: Date;
}

/**
 * Repository for database file storage operations.
 * Uses arquivos_meta for metadata and arquivos_data for binary content.
 */
export class FileStorageRepository {
    /**
     * Save a file to the database.
     * Inserts metadata into arquivos_meta and binary content into arquivos_data.
     */
    async saveFile(
        fileName: string,
        fileSize: number,
        mimeType: string,
        fileContent: Buffer
    ): Promise<ArquivoMetaDTO> {
        return db.transaction(async (connection) => {
            // Insert metadata
            const [metaResult] = await connection.execute<ResultSetHeader>(
                `INSERT INTO arquivos_meta (file_name, file_size, mime_type) VALUES (?, ?, ?)`,
                [fileName, fileSize, mimeType]
            );

            const arquivoId = metaResult.insertId;

            // Insert binary content with same ID
            await connection.execute(
                `INSERT INTO arquivos_data (id, file_content) VALUES (?, ?)`,
                [arquivoId, fileContent]
            );

            return {
                id: arquivoId,
                fileName,
                fileSize,
                mimeType,
                uploadedAt: new Date(),
            };
        });
    }

    /**
     * Get file binary content by ID.
     */
    async getFileContent(arquivoId: number): Promise<Buffer | null> {
        const rows = await db.query<{ file_content: Buffer }[]>(
            'SELECT file_content FROM arquivos_data WHERE id = ?',
            [arquivoId]
        );

        return rows[0]?.file_content || null;
    }

    /**
     * Get file metadata by ID.
     */
    async getFileMeta(arquivoId: number): Promise<ArquivoMetaDTO | null> {
        const rows = await db.query<ArquivoMetaRow[]>(
            'SELECT * FROM arquivos_meta WHERE id = ?',
            [arquivoId]
        );

        if (!rows[0]) return null;

        return {
            id: rows[0].id,
            fileName: rows[0].file_name,
            fileSize: rows[0].file_size,
            mimeType: rows[0].mime_type,
            uploadedAt: rows[0].uploaded_at,
        };
    }

    /**
     * Delete a file from the database.
     * Due to CASCADE, deleting from arquivos_meta also removes arquivos_data.
     */
    async deleteFile(arquivoId: number): Promise<void> {
        await db.query('DELETE FROM arquivos_meta WHERE id = ?', [arquivoId]);
    }
}

export const fileStorageRepository = new FileStorageRepository();
