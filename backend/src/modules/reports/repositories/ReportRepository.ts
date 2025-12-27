import { db } from '../../../shared/infra/database/db';
import { ReportDTO, ReportVersionDTO, CreateReportDTO, ReportDependencyDTO, ReportFileDTO } from '../dtos';
import { ResultSetHeader } from 'mysql2';

interface ReportRow {
    id: number;
    name: string;
    description: string | null;
    type: 'global' | 'exclusive';
    support_visible: boolean;
    created_at: Date;
    created_by: number | null;
    latest_version?: string;
    latest_version_status?: 'pending' | 'approved';
}

interface VersionRow {
    id: number;
    report_id: number;
    version_number: string;
    jrxml_path: string | null;
    jasper_path: string | null;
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
    file_type: 'jrxml' | 'jasper' | 'image' | 'other';
    file_name: string;
    file_path: string | null;
    arquivo_id: number | null;
    file_size: number | null;
    mime_type: string | null;
}

interface DependencyRow {
    id: number;
    parent_report_id: number;
    dependency_type: 'subreport' | 'image';
    dependency_name: string;
    file_path: string | null;
    arquivo_id: number | null;
}

export class ReportRepository {
    async create(data: CreateReportDTO, createdBy: number): Promise<ReportDTO> {
        return db.transaction(async (connection) => {
            const supportVisible = data.supportVisible !== undefined ? data.supportVisible : true;

            const [result] = await connection.execute<ResultSetHeader>(
                `INSERT INTO reports (name, description, type, support_visible, created_by) VALUES (?, ?, ?, ?, ?)`,
                [data.name, data.description || null, data.type, supportVisible, createdBy]
            );

            const reportId = result.insertId;

            // If exclusive, add client assignments
            if (data.type === 'exclusive' && data.clientIds?.length) {
                for (const clientId of data.clientIds) {
                    await connection.execute(
                        `INSERT INTO report_client_assignments (report_id, client_id) VALUES (?, ?)`,
                        [reportId, clientId]
                    );
                }
            }

            return {
                id: reportId,
                name: data.name,
                description: data.description || null,
                type: data.type,
                supportVisible,
                createdAt: new Date(),
                createdBy,
                assignedClients: data.clientIds,
            };
        });
    }

    async findById(id: number): Promise<ReportDTO | null> {
        const rows = await db.query<ReportRow[]>(
            'SELECT * FROM reports WHERE id = ?',
            [id]
        );

        if (!rows[0]) return null;

        const versions = await this.getVersionsByReportId(id);
        const assignedClients = await this.getAssignedClients(id);

        return {
            id: rows[0].id,
            name: rows[0].name,
            description: rows[0].description,
            type: rows[0].type,
            supportVisible: rows[0].support_visible,
            createdAt: rows[0].created_at,
            createdBy: rows[0].created_by,
            latestVersion: versions[0]?.versionNumber,
            versions,
            assignedClients,
        };
    }

    async findByName(name: string): Promise<ReportDTO | null> {
        const rows = await db.query<ReportRow[]>(
            'SELECT * FROM reports WHERE name = ?',
            [name]
        );

        if (!rows[0]) return null;

        return {
            id: rows[0].id,
            name: rows[0].name,
            description: rows[0].description,
            type: rows[0].type,
            supportVisible: rows[0].support_visible,
            createdAt: rows[0].created_at,
            createdBy: rows[0].created_by,
        };
    }

    /**
     * Check if a report with the same name and type already exists.
     * For exclusive reports, also checks if any of the clients overlap.
     */
    async checkDuplicateReport(
        name: string,
        type: 'global' | 'exclusive',
        clientIds?: number[]
    ): Promise<{ isDuplicate: boolean; conflictingReport?: ReportDTO; conflictingClients?: string[] }> {
        // Find all reports with the same name
        const rows = await db.query<ReportRow[]>(
            'SELECT * FROM reports WHERE name = ?',
            [name]
        );

        if (rows.length === 0) {
            return { isDuplicate: false };
        }

        for (const row of rows) {
            // Case 1: Global report - cannot have another global report with same name
            if (type === 'global' && row.type === 'global') {
                return {
                    isDuplicate: true,
                    conflictingReport: {
                        id: row.id,
                        name: row.name,
                        description: row.description,
                        type: row.type,
                        supportVisible: row.support_visible,
                        createdAt: row.created_at,
                        createdBy: row.created_by,
                    }
                };
            }

            // Case 2: Exclusive report - check for client overlap
            if (type === 'exclusive' && row.type === 'exclusive' && clientIds && clientIds.length > 0) {
                const existingClients = await this.getAssignedClients(row.id);
                const overlappingClients = clientIds.filter(id => existingClients.includes(id));

                if (overlappingClients.length > 0) {
                    // Get client names for the error message
                    const clientNames = await db.query<{ name: string }[]>(
                        'SELECT name FROM clients WHERE id IN (?)',
                        [overlappingClients]
                    );

                    return {
                        isDuplicate: true,
                        conflictingReport: {
                            id: row.id,
                            name: row.name,
                            description: row.description,
                            type: row.type,
                            supportVisible: row.support_visible,
                            createdAt: row.created_at,
                            createdBy: row.created_by,
                        },
                        conflictingClients: clientNames.map(c => c.name)
                    };
                }
            }
        }

        // No conflicts found - different types or non-overlapping clients
        return { isDuplicate: false };
    }

    async findAll(): Promise<ReportDTO[]> {
        // Get reports with latest version and its validation status
        const rows = await db.query<ReportRow[]>(`
            SELECT r.*, 
                   (SELECT version_number FROM report_versions WHERE report_id = r.id ORDER BY uploaded_at DESC LIMIT 1) as latest_version,
                   (SELECT validation_status FROM report_versions WHERE report_id = r.id ORDER BY uploaded_at DESC LIMIT 1) as latest_version_status
            FROM reports r 
            ORDER BY r.created_at DESC
        `);

        // Get all client assignments with client names
        const assignments = await db.query<{ report_id: number; client_id: number; client_name: string }[]>(`
            SELECT rca.report_id, rca.client_id, c.name as client_name
            FROM report_client_assignments rca
            JOIN clients c ON c.id = rca.client_id
        `);

        // Group assignments by report_id
        const assignmentMap = new Map<number, { ids: number[]; names: string[] }>();
        for (const a of assignments) {
            if (!assignmentMap.has(a.report_id)) {
                assignmentMap.set(a.report_id, { ids: [], names: [] });
            }
            assignmentMap.get(a.report_id)!.ids.push(a.client_id);
            assignmentMap.get(a.report_id)!.names.push(a.client_name);
        }

        return rows.map(row => ({
            id: row.id,
            name: row.name,
            description: row.description,
            type: row.type,
            supportVisible: row.support_visible,
            createdAt: row.created_at,
            createdBy: row.created_by,
            latestVersion: row.latest_version || undefined,
            latestVersionStatus: row.latest_version_status || undefined,
            assignedClients: assignmentMap.get(row.id)?.ids,
            assignedClientNames: assignmentMap.get(row.id)?.names,
        }));
    }

    async createVersion(
        reportId: number,
        versionNumber: string,
        changelog: string,
        uploadedBy: number
    ): Promise<ReportVersionDTO> {
        const result = await db.query<ResultSetHeader>(
            `INSERT INTO report_versions (report_id, version_number, jrxml_path, jasper_path, changelog, validation_status, uploaded_by)
       VALUES (?, ?, NULL, NULL, ?, 'pending', ?)`,
            [reportId, versionNumber, changelog, uploadedBy]
        );

        return {
            id: (result as unknown as ResultSetHeader).insertId,
            reportId,
            versionNumber,
            jrxmlPath: null,
            jasperPath: null,
            changelog,
            validationStatus: 'pending',
            validatedBy: null,
            validatedAt: null,
            uploadedBy,
            uploadedAt: new Date(),
        };
    }

    async addFile(
        versionId: number,
        fileType: 'jrxml' | 'jasper' | 'image' | 'other',
        fileName: string,
        arquivoId: number,
        fileSize: number,
        mimeType: string
    ): Promise<ReportFileDTO> {
        const result = await db.query<ResultSetHeader>(
            `INSERT INTO report_files (version_id, file_type, file_name, file_path, arquivo_id, file_size, mime_type) VALUES (?, ?, ?, NULL, ?, ?, ?)`,
            [versionId, fileType, fileName, arquivoId, fileSize, mimeType]
        );

        return {
            id: (result as unknown as ResultSetHeader).insertId,
            versionId,
            fileType,
            fileName,
            filePath: null,
            arquivoId,
            fileSize,
            mimeType,
        };
    }

    async getFilesByVersionId(versionId: number): Promise<ReportFileDTO[]> {
        const rows = await db.query<FileRow[]>(
            'SELECT * FROM report_files WHERE version_id = ?',
            [versionId]
        );

        return rows.map(row => ({
            id: row.id,
            versionId: row.version_id,
            fileType: row.file_type,
            fileName: row.file_name,
            filePath: row.file_path,
            arquivoId: row.arquivo_id,
            fileSize: row.file_size,
            mimeType: row.mime_type,
        }));
    }

    async getVersionsByReportId(reportId: number): Promise<ReportVersionDTO[]> {
        const rows = await db.query<VersionRow[]>(
            'SELECT * FROM report_versions WHERE report_id = ? ORDER BY uploaded_at DESC',
            [reportId]
        );

        return rows.map(row => ({
            id: row.id,
            reportId: row.report_id,
            versionNumber: row.version_number,
            jrxmlPath: row.jrxml_path,
            jasperPath: row.jasper_path,
            changelog: row.changelog,
            validationStatus: row.validation_status,
            validatedBy: row.validated_by,
            validatedAt: row.validated_at,
            uploadedBy: row.uploaded_by,
            uploadedAt: row.uploaded_at,
        }));
    }

    async getVersionById(versionId: number): Promise<ReportVersionDTO | null> {
        const rows = await db.query<VersionRow[]>(
            'SELECT * FROM report_versions WHERE id = ?',
            [versionId]
        );

        if (!rows[0]) return null;

        const files = await this.getFilesByVersionId(versionId);

        return {
            id: rows[0].id,
            reportId: rows[0].report_id,
            versionNumber: rows[0].version_number,
            jrxmlPath: rows[0].jrxml_path,
            jasperPath: rows[0].jasper_path,
            changelog: rows[0].changelog,
            validationStatus: rows[0].validation_status,
            validatedBy: rows[0].validated_by,
            validatedAt: rows[0].validated_at,
            uploadedBy: rows[0].uploaded_by,
            uploadedAt: rows[0].uploaded_at,
            files,
        };
    }

    async getLatestVersion(reportId: number): Promise<ReportVersionDTO | null> {
        const rows = await db.query<VersionRow[]>(
            'SELECT * FROM report_versions WHERE report_id = ? ORDER BY uploaded_at DESC LIMIT 1',
            [reportId]
        );

        if (!rows[0]) return null;

        const files = await this.getFilesByVersionId(rows[0].id);

        return {
            id: rows[0].id,
            reportId: rows[0].report_id,
            versionNumber: rows[0].version_number,
            jrxmlPath: rows[0].jrxml_path,
            jasperPath: rows[0].jasper_path,
            changelog: rows[0].changelog,
            validationStatus: rows[0].validation_status,
            validatedBy: rows[0].validated_by,
            validatedAt: rows[0].validated_at,
            uploadedBy: rows[0].uploaded_by,
            uploadedAt: rows[0].uploaded_at,
            files,
        };
    }

    async getAssignedClients(reportId: number): Promise<number[]> {
        const rows = await db.query<{ client_id: number }[]>(
            'SELECT client_id FROM report_client_assignments WHERE report_id = ?',
            [reportId]
        );

        return rows.map(r => r.client_id);
    }

    async addClientAssignment(reportId: number, clientId: number): Promise<void> {
        await db.query(
            'INSERT IGNORE INTO report_client_assignments (report_id, client_id) VALUES (?, ?)',
            [reportId, clientId]
        );
    }

    async removeClientAssignment(reportId: number, clientId: number): Promise<void> {
        await db.query(
            'DELETE FROM report_client_assignments WHERE report_id = ? AND client_id = ?',
            [reportId, clientId]
        );
    }

    // Dependencies (legacy - kept for backwards compatibility)
    async addDependency(
        parentReportId: number,
        type: 'subreport' | 'image',
        name: string,
        arquivoId: number
    ): Promise<ReportDependencyDTO> {
        const result = await db.query<ResultSetHeader>(
            `INSERT INTO report_dependencies (parent_report_id, dependency_type, dependency_name, file_path, arquivo_id)
       VALUES (?, ?, ?, NULL, ?)`,
            [parentReportId, type, name, arquivoId]
        );

        return {
            id: (result as unknown as ResultSetHeader).insertId,
            parentReportId,
            dependencyType: type,
            dependencyName: name,
            filePath: null,
            arquivoId,
        };
    }

    async getDependencies(reportId: number): Promise<ReportDependencyDTO[]> {
        const rows = await db.query<DependencyRow[]>(
            'SELECT * FROM report_dependencies WHERE parent_report_id = ?',
            [reportId]
        );

        return rows.map(row => ({
            id: row.id,
            parentReportId: row.parent_report_id,
            dependencyType: row.dependency_type,
            dependencyName: row.dependency_name,
            filePath: row.file_path,
            arquivoId: row.arquivo_id,
        }));
    }

    async updateSupportVisible(reportId: number, supportVisible: boolean): Promise<void> {
        await db.query(
            'UPDATE reports SET support_visible = ? WHERE id = ?',
            [supportVisible, reportId]
        );
    }

    async updateReport(
        reportId: number,
        data: { description?: string; type?: 'global' | 'exclusive' }
    ): Promise<void> {
        const updates: string[] = [];
        const values: (string | boolean)[] = [];

        if (data.description !== undefined) {
            updates.push('description = ?');
            values.push(data.description);
        }

        if (data.type !== undefined) {
            updates.push('type = ?');
            values.push(data.type);
        }

        if (updates.length === 0) return;

        values.push(reportId as unknown as string);
        await db.query(
            `UPDATE reports SET ${updates.join(', ')} WHERE id = ?`,
            values
        );
    }

    async updateClientAssignments(reportId: number, clientIds: number[]): Promise<void> {
        // Remove all current assignments
        await db.query(
            'DELETE FROM report_client_assignments WHERE report_id = ?',
            [reportId]
        );

        // Add new assignments
        for (const clientId of clientIds) {
            await db.query(
                'INSERT INTO report_client_assignments (report_id, client_id) VALUES (?, ?)',
                [reportId, clientId]
            );
        }
    }

    async updateVersion(versionId: number, changelog: string): Promise<void> {
        await db.query(
            'UPDATE report_versions SET changelog = ? WHERE id = ?',
            [changelog, versionId]
        );
    }

    async updateValidationStatus(
        versionId: number,
        status: 'pending' | 'approved',
        validatedBy: number | null
    ): Promise<void> {
        await db.query(
            'UPDATE report_versions SET validation_status = ?, validated_by = ?, validated_at = ? WHERE id = ?',
            [status, validatedBy, status === 'approved' ? new Date() : null, versionId]
        );
    }

    async deleteVersion(versionId: number): Promise<{ arquivoIds: number[] }> {
        // Get all file arquivoIds to delete from storage
        const files = await db.query<{ arquivo_id: number | null }[]>(
            'SELECT arquivo_id FROM report_files WHERE version_id = ?',
            [versionId]
        );

        const arquivoIds = files
            .filter(f => f.arquivo_id !== null)
            .map(f => f.arquivo_id as number);

        // Delete report files
        await db.query(
            'DELETE FROM report_files WHERE version_id = ?',
            [versionId]
        );

        // Delete the version
        await db.query(
            'DELETE FROM report_versions WHERE id = ?',
            [versionId]
        );

        return { arquivoIds };
    }

    async deleteVersionFiles(versionId: number): Promise<{ arquivoIds: number[] }> {
        // Get all file arquivoIds to delete from storage
        const files = await db.query<{ arquivo_id: number | null }[]>(
            'SELECT arquivo_id FROM report_files WHERE version_id = ?',
            [versionId]
        );

        const arquivoIds = files
            .filter(f => f.arquivo_id !== null)
            .map(f => f.arquivo_id as number);

        // Delete report files references
        await db.query(
            'DELETE FROM report_files WHERE version_id = ?',
            [versionId]
        );

        return { arquivoIds };
    }
}

export const reportRepository = new ReportRepository();
