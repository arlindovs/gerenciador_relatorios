import { db } from '../../../shared/infra/database/db';
import { ApplicationDTO, ApplicationVersionDTO, CreateApplicationDTO, ApplicationFileDTO } from '../dtos';
import { ResultSetHeader } from 'mysql2';

interface ApplicationRow {
    id: number;
    name: string;
    description: string | null;
    support_visible: boolean;
    created_at: Date;
    created_by: number | null;
    latest_version?: string;
    latest_version_status?: 'pending' | 'approved';
}

interface VersionRow {
    id: number;
    application_id: number;
    version_number: string;
    changelog: string;
    validation_status: 'pending' | 'approved';
    validated_by: number | null;
    validated_at: Date | null;
    uploaded_by: number;
    uploaded_at: Date;
}

interface FileRow {
    id: number;
    version_id: number;
    file_name: string;
    file_path: string | null;
    arquivo_id: number | null;
    file_size: number | null;
    mime_type: string | null;
}

class ApplicationRepository {
    async create(data: CreateApplicationDTO, createdBy: number): Promise<ApplicationDTO> {
        return db.transaction(async (connection) => {
            const supportVisible = data.supportVisible !== undefined ? data.supportVisible : true;
            const description = data.description !== undefined ? data.description : null;
            const name = data.name || '';
            const userId = createdBy !== undefined ? createdBy : null;

            const [result] = await connection.execute<ResultSetHeader>(
                `INSERT INTO applications (name, description, support_visible, created_by) VALUES (?, ?, ?, ?)`,
                [name, description, supportVisible, userId]
            );

            return {
                id: result.insertId,
                name: name,
                description: description,
                supportVisible,
                createdAt: new Date(),
                createdBy: userId,
            };
        });
    }

    async findById(id: number): Promise<ApplicationDTO | null> {
        const rows = await db.query<ApplicationRow[]>(
            `SELECT a.*, 
                    (SELECT version_number FROM application_versions 
                     WHERE application_id = a.id 
                     ORDER BY uploaded_at DESC LIMIT 1) as latest_version,
                    (SELECT validation_status FROM application_versions 
                     WHERE application_id = a.id 
                     ORDER BY uploaded_at DESC LIMIT 1) as latest_version_status
             FROM applications a 
             WHERE a.id = ?`,
            [id]
        );

        if (!rows[0]) return null;

        const row = rows[0];
        return {
            id: row.id,
            name: row.name,
            description: row.description,
            supportVisible: row.support_visible,
            createdAt: row.created_at,
            createdBy: row.created_by,
            latestVersion: row.latest_version,
            latestVersionStatus: row.latest_version_status,
        };
    }

    async findByName(name: string): Promise<ApplicationDTO | null> {
        const rows = await db.query<ApplicationRow[]>(
            `SELECT * FROM applications WHERE name = ?`,
            [name]
        );

        if (!rows[0]) return null;

        const row = rows[0];
        return {
            id: row.id,
            name: row.name,
            description: row.description,
            supportVisible: row.support_visible,
            createdAt: row.created_at,
            createdBy: row.created_by,
        };
    }

    async findAll(): Promise<ApplicationDTO[]> {
        const rows = await db.query<ApplicationRow[]>(
            `SELECT a.*, 
                    (SELECT version_number FROM application_versions 
                     WHERE application_id = a.id 
                     ORDER BY uploaded_at DESC LIMIT 1) as latest_version,
                    (SELECT validation_status FROM application_versions 
                     WHERE application_id = a.id 
                     ORDER BY uploaded_at DESC LIMIT 1) as latest_version_status
             FROM applications a
             ORDER BY a.name ASC`
        );

        return rows.map(row => ({
            id: row.id,
            name: row.name,
            description: row.description,
            supportVisible: row.support_visible,
            createdAt: row.created_at,
            createdBy: row.created_by,
            latestVersion: row.latest_version,
            latestVersionStatus: row.latest_version_status,
        }));
    }

    async createVersion(
        applicationId: number,
        versionNumber: string,
        changelog: string,
        uploadedBy: number
    ): Promise<ApplicationVersionDTO> {
        // Ensure all parameters have valid values
        const appId = applicationId !== undefined ? applicationId : null;
        const version = versionNumber || '';
        const changelogText = changelog || '';
        const userId = uploadedBy !== undefined ? uploadedBy : null;

        const result = await db.query<ResultSetHeader>(
            `INSERT INTO application_versions (application_id, version_number, changelog, uploaded_by, validation_status)
             VALUES (?, ?, ?, ?, 'pending')`,
            [appId, version, changelogText, userId]
        );

        return {
            id: (result as unknown as ResultSetHeader).insertId,
            applicationId: appId as number,
            versionNumber: version,
            changelog: changelogText,
            validationStatus: 'pending',
            validatedBy: null,
            validatedAt: null,
            uploadedBy: userId as number,
            uploadedAt: new Date(),
        };
    }

    async addFile(
        versionId: number,
        fileName: string,
        arquivoId: number,
        fileSize: number,
        mimeType: string
    ): Promise<ApplicationFileDTO> {
        // Ensure all parameters have valid values
        const vId = versionId !== undefined ? versionId : null;
        const fName = fileName || '';
        const aId = arquivoId !== undefined ? arquivoId : null;
        const fSize = fileSize !== undefined ? fileSize : 0;
        const mime = mimeType || 'application/octet-stream';

        const result = await db.query<ResultSetHeader>(
            `INSERT INTO application_files (version_id, file_name, arquivo_id, file_size, mime_type)
             VALUES (?, ?, ?, ?, ?)`,
            [vId, fName, aId, fSize, mime]
        );

        return {
            id: (result as unknown as ResultSetHeader).insertId,
            versionId: vId as number,
            fileName: fName,
            filePath: null,
            arquivoId: aId,
            fileSize: fSize,
            mimeType: mime,
        };
    }

    async getFilesByVersionId(versionId: number): Promise<ApplicationFileDTO[]> {
        const rows = await db.query<FileRow[]>(
            `SELECT * FROM application_files WHERE version_id = ?`,
            [versionId]
        );

        return rows.map(row => ({
            id: row.id,
            versionId: row.version_id,
            fileName: row.file_name,
            filePath: row.file_path,
            arquivoId: row.arquivo_id,
            fileSize: row.file_size,
            mimeType: row.mime_type,
        }));
    }

    async getVersionsByApplicationId(applicationId: number): Promise<ApplicationVersionDTO[]> {
        const rows = await db.query<VersionRow[]>(
            `SELECT * FROM application_versions WHERE application_id = ? ORDER BY uploaded_at DESC`,
            [applicationId]
        );

        return rows.map(row => ({
            id: row.id,
            applicationId: row.application_id,
            versionNumber: row.version_number,
            changelog: row.changelog,
            validationStatus: row.validation_status,
            validatedBy: row.validated_by,
            validatedAt: row.validated_at,
            uploadedBy: row.uploaded_by,
            uploadedAt: row.uploaded_at,
        }));
    }

    async getVersionById(versionId: number): Promise<ApplicationVersionDTO | null> {
        const rows = await db.query<VersionRow[]>(
            `SELECT * FROM application_versions WHERE id = ?`,
            [versionId]
        );

        if (!rows[0]) return null;

        const row = rows[0];
        return {
            id: row.id,
            applicationId: row.application_id,
            versionNumber: row.version_number,
            changelog: row.changelog,
            validationStatus: row.validation_status,
            validatedBy: row.validated_by,
            validatedAt: row.validated_at,
            uploadedBy: row.uploaded_by,
            uploadedAt: row.uploaded_at,
        };
    }

    async getLatestVersion(applicationId: number): Promise<ApplicationVersionDTO | null> {
        const rows = await db.query<VersionRow[]>(
            `SELECT * FROM application_versions 
             WHERE application_id = ? 
             ORDER BY uploaded_at DESC 
             LIMIT 1`,
            [applicationId]
        );

        if (!rows[0]) return null;

        const row = rows[0];
        return {
            id: row.id,
            applicationId: row.application_id,
            versionNumber: row.version_number,
            changelog: row.changelog,
            validationStatus: row.validation_status,
            validatedBy: row.validated_by,
            validatedAt: row.validated_at,
            uploadedBy: row.uploaded_by,
            uploadedAt: row.uploaded_at,
        };
    }

    async updateSupportVisible(applicationId: number, supportVisible: boolean): Promise<void> {
        await db.query(
            `UPDATE applications SET support_visible = ? WHERE id = ?`,
            [supportVisible, applicationId]
        );
    }

    async updateApplication(
        applicationId: number,
        data: { description?: string }
    ): Promise<void> {
        const updates: string[] = [];
        const values: (string | number)[] = [];

        if (data.description !== undefined) {
            updates.push('description = ?');
            values.push(data.description);
        }

        if (updates.length === 0) return;

        values.push(applicationId);
        await db.query(
            `UPDATE applications SET ${updates.join(', ')} WHERE id = ?`,
            values
        );
    }

    async updateVersion(versionId: number, changelog: string): Promise<void> {
        await db.query(
            `UPDATE application_versions SET changelog = ? WHERE id = ?`,
            [changelog, versionId]
        );
    }

    async updateValidationStatus(
        versionId: number,
        status: 'pending' | 'approved',
        validatedBy: number | null
    ): Promise<void> {
        await db.query(
            `UPDATE application_versions 
             SET validation_status = ?, validated_by = ?, validated_at = ? 
             WHERE id = ?`,
            [status, validatedBy, status === 'approved' ? new Date() : null, versionId]
        );
    }

    async deleteVersion(versionId: number): Promise<{ arquivoIds: number[] }> {
        // Get arquivo IDs before deleting
        const files = await db.query<{ arquivo_id: number | null }[]>(
            `SELECT arquivo_id FROM application_files WHERE version_id = ?`,
            [versionId]
        );

        const arquivoIds = files
            .filter(f => f.arquivo_id !== null)
            .map(f => f.arquivo_id as number);

        // Delete files
        await db.query(
            `DELETE FROM application_files WHERE version_id = ?`,
            [versionId]
        );

        // Delete the version
        await db.query(
            `DELETE FROM application_versions WHERE id = ?`,
            [versionId]
        );

        return { arquivoIds };
    }

    async deleteVersionFiles(versionId: number): Promise<{ arquivoIds: number[] }> {
        // Get arquivo IDs before deleting
        const files = await db.query<{ arquivo_id: number | null }[]>(
            `SELECT arquivo_id FROM application_files WHERE version_id = ?`,
            [versionId]
        );

        const arquivoIds = files
            .filter(f => f.arquivo_id !== null)
            .map(f => f.arquivo_id as number);

        // Delete the files
        await db.query(
            `DELETE FROM application_files WHERE version_id = ?`,
            [versionId]
        );

        return { arquivoIds };
    }
}

export const applicationRepository = new ApplicationRepository();
