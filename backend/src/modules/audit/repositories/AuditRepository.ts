import { db } from '../../../shared/infra/database/db';

interface AuditLogRow {
    id: number;
    user_id: number | null;
    user_name: string | null;
    action: string;
    entity_type: string;
    entity_id: number | null;
    details: string | Record<string, unknown> | null;
    ip_address: string | null;
    created_at: Date;
}

export interface AuditLogDTO {
    id: number;
    userId: number | null;
    userName: string | null;
    action: string;
    entityType: string;
    entityId: number | null;
    details: Record<string, unknown> | null;
    ipAddress: string | null;
    createdAt: Date;
}

interface AuditLogFilters {
    userId?: number;
    action?: string;
    entityType?: string;
    entityId?: number;
    startDate?: Date;
    endDate?: Date;
    limit?: number;
    offset?: number;
}

export class AuditRepository {
    async findAll(filters: AuditLogFilters = {}): Promise<AuditLogDTO[]> {
        let query = `
      SELECT al.*, u.name as user_name
      FROM audit_logs al
      LEFT JOIN users u ON al.user_id = u.id
      WHERE 1=1
    `;
        const params: unknown[] = [];

        if (filters.userId) {
            query += ' AND al.user_id = ?';
            params.push(filters.userId);
        }
        if (filters.action) {
            query += ' AND al.action = ?';
            params.push(filters.action);
        }
        if (filters.entityType) {
            query += ' AND al.entity_type = ?';
            params.push(filters.entityType);
        }
        if (filters.entityId) {
            query += ' AND al.entity_id = ?';
            params.push(filters.entityId);
        }
        if (filters.startDate) {
            query += ' AND al.created_at >= ?';
            params.push(filters.startDate);
        }
        if (filters.endDate) {
            query += ' AND al.created_at <= ?';
            params.push(filters.endDate);
        }

        query += ' ORDER BY al.created_at DESC';

        // LIMIT and OFFSET cannot be used as prepared statement parameters in MySQL
        // So we interpolate them directly into the query after validating they are integers
        if (filters.limit !== undefined && filters.limit !== null) {
            const limit = Math.max(0, Math.floor(Number(filters.limit)));
            query += ` LIMIT ${limit}`;
        }
        if (filters.offset !== undefined && filters.offset !== null) {
            const offset = Math.max(0, Math.floor(Number(filters.offset)));
            query += ` OFFSET ${offset}`;
        }

        const rows = await db.query<AuditLogRow[]>(query, params);

        return rows.map(row => this.mapRowToDto(row));
    }

    async findByReport(reportId: number): Promise<AuditLogDTO[]> {
        const rows = await db.query<AuditLogRow[]>(
            `SELECT al.*, u.name as user_name
       FROM audit_logs al
       LEFT JOIN users u ON al.user_id = u.id
       WHERE (al.entity_type = 'report' AND al.entity_id = ?)
          OR (al.entity_type = 'report_version' AND JSON_EXTRACT(al.details, '$.reportId') = ?)
          OR (al.entity_type = 'deployment' AND JSON_EXTRACT(al.details, '$.reportId') = ?)
          OR (al.entity_type = 'global_deployment' AND JSON_EXTRACT(al.details, '$.reportId') = ?)
       ORDER BY al.created_at DESC`,
            [reportId, reportId, reportId, reportId]
        );

        return rows.map(row => this.mapRowToDto(row));
    }

    async findByClient(clientId: number): Promise<AuditLogDTO[]> {
        const rows = await db.query<AuditLogRow[]>(
            `SELECT al.*, u.name as user_name
       FROM audit_logs al
       LEFT JOIN users u ON al.user_id = u.id
       WHERE (al.entity_type = 'client' AND al.entity_id = ?)
          OR (al.entity_type = 'deployment' AND JSON_EXTRACT(al.details, '$.clientId') = ?)
       ORDER BY al.created_at DESC`,
            [clientId, clientId]
        );

        return rows.map(row => this.mapRowToDto(row));
    }

    private mapRowToDto(row: AuditLogRow): AuditLogDTO {
        return {
            id: row.id,
            userId: row.user_id,
            userName: row.user_name,
            action: row.action,
            entityType: row.entity_type,
            entityId: row.entity_id,
            details: row.details ? (typeof row.details === 'string' ? JSON.parse(row.details) : row.details) : null,
            ipAddress: row.ip_address,
            createdAt: row.created_at,
        };
    }
}

export const auditRepository = new AuditRepository();
