import { db } from '../../../shared/infra/database/db';
import { DeploymentDTO, GlobalDeploymentDTO } from '../dtos';
import { ResultSetHeader } from 'mysql2';

interface DeploymentRow {
    id: number;
    client_id: number;
    client_name: string;
    client_key: string;
    report_id: number;
    report_name: string;
    version_id: number;
    version_number: number;
    is_override: boolean;
    deployed_by: number;
    deployed_at: Date;
}

interface GlobalDeploymentRow {
    id: number;
    report_id: number;
    report_name: string;
    version_id: number;
    version_number: number;
    deployed_by: number;
    deployed_at: Date;
}

export class DeploymentRepository {
    async createOrUpdate(
        clientId: number,
        reportId: number,
        versionId: number,
        isOverride: boolean,
        deployedBy: number
    ): Promise<DeploymentDTO> {
        // Use INSERT ... ON DUPLICATE KEY UPDATE for upsert
        await db.query(
            `INSERT INTO deployments (client_id, report_id, version_id, is_override, deployed_by, deployed_at)
       VALUES (?, ?, ?, ?, ?, NOW())
       ON DUPLICATE KEY UPDATE version_id = ?, is_override = ?, deployed_by = ?, deployed_at = NOW()`,
            [clientId, reportId, versionId, isOverride, deployedBy, versionId, isOverride, deployedBy]
        );

        return (await this.findByClientAndReport(clientId, reportId))!;
    }

    async findByClientAndReport(clientId: number, reportId: number): Promise<DeploymentDTO | null> {
        const rows = await db.query<DeploymentRow[]>(
            `SELECT d.*, c.name as client_name, c.client_key, r.name as report_name, v.version_number
       FROM deployments d
       JOIN clients c ON d.client_id = c.id
       JOIN reports r ON d.report_id = r.id
       JOIN report_versions v ON d.version_id = v.id
       WHERE d.client_id = ? AND d.report_id = ?`,
            [clientId, reportId]
        );

        if (!rows[0]) return null;

        return this.mapDeploymentRow(rows[0]);
    }

    async findByClient(clientId: number): Promise<DeploymentDTO[]> {
        const rows = await db.query<DeploymentRow[]>(
            `SELECT d.*, c.name as client_name, c.client_key, r.name as report_name, v.version_number
       FROM deployments d
       JOIN clients c ON d.client_id = c.id
       JOIN reports r ON d.report_id = r.id
       JOIN report_versions v ON d.version_id = v.id
       WHERE d.client_id = ?
       ORDER BY d.deployed_at DESC`,
            [clientId]
        );

        return rows.map(row => this.mapDeploymentRow(row));
    }

    async findByClientKey(clientKey: string): Promise<DeploymentDTO[]> {
        const rows = await db.query<DeploymentRow[]>(
            `SELECT d.*, c.name as client_name, c.client_key, r.name as report_name, v.version_number
       FROM deployments d
       JOIN clients c ON d.client_id = c.id
       JOIN reports r ON d.report_id = r.id
       JOIN report_versions v ON d.version_id = v.id
       WHERE c.client_key = ?
       ORDER BY d.deployed_at DESC`,
            [clientKey]
        );

        return rows.map(row => this.mapDeploymentRow(row));
    }

    async findByReport(reportId: number): Promise<DeploymentDTO[]> {
        const rows = await db.query<DeploymentRow[]>(
            `SELECT d.*, c.name as client_name, c.client_key, r.name as report_name, v.version_number
       FROM deployments d
       JOIN clients c ON d.client_id = c.id
       JOIN reports r ON d.report_id = r.id
       JOIN report_versions v ON d.version_id = v.id
       WHERE d.report_id = ?
       ORDER BY d.deployed_at DESC`,
            [reportId]
        );

        return rows.map(row => this.mapDeploymentRow(row));
    }

    async delete(id: number): Promise<void> {
        await db.query('DELETE FROM deployments WHERE id = ?', [id]);
    }

    // Global deployments
    async createOrUpdateGlobal(
        reportId: number,
        versionId: number,
        deployedBy: number
    ): Promise<GlobalDeploymentDTO> {
        await db.query(
            `INSERT INTO global_deployments (report_id, version_id, deployed_by, deployed_at)
       VALUES (?, ?, ?, NOW())
       ON DUPLICATE KEY UPDATE version_id = ?, deployed_by = ?, deployed_at = NOW()`,
            [reportId, versionId, deployedBy, versionId, deployedBy]
        );

        return (await this.findGlobalByReport(reportId))!;
    }

    async findGlobalByReport(reportId: number): Promise<GlobalDeploymentDTO | null> {
        const rows = await db.query<GlobalDeploymentRow[]>(
            `SELECT gd.*, r.name as report_name, v.version_number
       FROM global_deployments gd
       JOIN reports r ON gd.report_id = r.id
       JOIN report_versions v ON gd.version_id = v.id
       WHERE gd.report_id = ?`,
            [reportId]
        );

        if (!rows[0]) return null;

        return {
            id: rows[0].id,
            reportId: rows[0].report_id,
            reportName: rows[0].report_name,
            versionId: rows[0].version_id,
            versionNumber: rows[0].version_number,
            deployedBy: rows[0].deployed_by,
            deployedAt: rows[0].deployed_at,
        };
    }

    async findAllGlobal(): Promise<GlobalDeploymentDTO[]> {
        const rows = await db.query<GlobalDeploymentRow[]>(
            `SELECT gd.*, r.name as report_name, v.version_number
       FROM global_deployments gd
       JOIN reports r ON gd.report_id = r.id
       JOIN report_versions v ON gd.version_id = v.id
       ORDER BY gd.deployed_at DESC`
        );

        return rows.map(row => ({
            id: row.id,
            reportId: row.report_id,
            reportName: row.report_name,
            versionId: row.version_id,
            versionNumber: row.version_number,
            deployedBy: row.deployed_by,
            deployedAt: row.deployed_at,
        }));
    }

    private mapDeploymentRow(row: DeploymentRow): DeploymentDTO {
        return {
            id: row.id,
            clientId: row.client_id,
            clientName: row.client_name,
            clientKey: row.client_key,
            reportId: row.report_id,
            reportName: row.report_name,
            versionId: row.version_id,
            versionNumber: row.version_number,
            isOverride: row.is_override,
            deployedBy: row.deployed_by,
            deployedAt: row.deployed_at,
        };
    }
}

export const deploymentRepository = new DeploymentRepository();
