import { db } from '../../../shared/infra/database/db';

interface ReportSearchResult {
    id: number;
    name: string;
    description: string | null;
    type: 'global' | 'exclusive';
    latestVersion: string | null;
    changelog: string | null;
    clientNames: string | null;
}

export class ChatRepository {
    /**
     * Busca relatórios por palavras-chave no nome, descrição ou changelog
     */
    async searchReports(keywords: string[]): Promise<ReportSearchResult[]> {
        if (keywords.length === 0) {
            return this.getRecentReports();
        }

        // Construir condições de busca
        const conditions: string[] = [];
        const params: string[] = [];

        for (const keyword of keywords) {
            const likePattern = `%${keyword}%`;
            conditions.push(`(
                r.name LIKE ? OR 
                r.description LIKE ? OR 
                rv.changelog LIKE ?
            )`);
            params.push(likePattern, likePattern, likePattern);
        }

        const query = `
            SELECT DISTINCT
                r.id,
                r.name,
                r.description,
                r.type,
                (SELECT version_number FROM report_versions WHERE report_id = r.id ORDER BY uploaded_at DESC LIMIT 1) as latestVersion,
                (SELECT changelog FROM report_versions WHERE report_id = r.id ORDER BY uploaded_at DESC LIMIT 1) as changelog,
                (SELECT GROUP_CONCAT(c.name SEPARATOR ', ') 
                 FROM report_client_assignments rca 
                 JOIN clients c ON c.id = rca.client_id 
                 WHERE rca.report_id = r.id) as clientNames
            FROM reports r
            LEFT JOIN report_versions rv ON rv.report_id = r.id
            WHERE ${conditions.join(' OR ')}
            LIMIT 20
        `;

        const rows = await db.query<ReportSearchResult[]>(query, params);
        return rows;
    }

    /**
     * Retorna os relatórios mais recentes
     */
    async getRecentReports(): Promise<ReportSearchResult[]> {
        const query = `
            SELECT 
                r.id,
                r.name,
                r.description,
                r.type,
                (SELECT version_number FROM report_versions WHERE report_id = r.id ORDER BY uploaded_at DESC LIMIT 1) as latestVersion,
                (SELECT changelog FROM report_versions WHERE report_id = r.id ORDER BY uploaded_at DESC LIMIT 1) as changelog,
                (SELECT GROUP_CONCAT(c.name SEPARATOR ', ') 
                 FROM report_client_assignments rca 
                 JOIN clients c ON c.id = rca.client_id 
                 WHERE rca.report_id = r.id) as clientNames
            FROM reports r
            ORDER BY r.created_at DESC
            LIMIT 10
        `;

        const rows = await db.query<ReportSearchResult[]>(query);
        return rows;
    }

    /**
     * Obtém estatísticas gerais dos relatórios
     */
    async getReportStats(): Promise<{ totalReports: number; globalReports: number; exclusiveReports: number; totalClients: number }> {
        const [stats] = await db.query<{ totalReports: number; globalReports: number; exclusiveReports: number }[]>(`
            SELECT 
                COUNT(*) as totalReports,
                SUM(CASE WHEN type = 'global' THEN 1 ELSE 0 END) as globalReports,
                SUM(CASE WHEN type = 'exclusive' THEN 1 ELSE 0 END) as exclusiveReports
            FROM reports
        `);

        const [clientStats] = await db.query<{ totalClients: number }[]>(`
            SELECT COUNT(*) as totalClients FROM clients WHERE is_active = true
        `);

        return {
            totalReports: stats?.totalReports || 0,
            globalReports: stats?.globalReports || 0,
            exclusiveReports: stats?.exclusiveReports || 0,
            totalClients: clientStats?.totalClients || 0,
        };
    }

    /**
     * Busca relatórios por cliente
     */
    async getReportsByClient(clientName: string): Promise<ReportSearchResult[]> {
        const query = `
            SELECT DISTINCT
                r.id,
                r.name,
                r.description,
                r.type,
                (SELECT version_number FROM report_versions WHERE report_id = r.id ORDER BY uploaded_at DESC LIMIT 1) as latestVersion,
                (SELECT changelog FROM report_versions WHERE report_id = r.id ORDER BY uploaded_at DESC LIMIT 1) as changelog,
                (SELECT GROUP_CONCAT(c2.name SEPARATOR ', ') 
                 FROM report_client_assignments rca2 
                 JOIN clients c2 ON c2.id = rca2.client_id 
                 WHERE rca2.report_id = r.id) as clientNames
            FROM reports r
            JOIN report_client_assignments rca ON rca.report_id = r.id
            JOIN clients c ON c.id = rca.client_id
            WHERE c.name LIKE ?
            LIMIT 20
        `;

        const rows = await db.query<ReportSearchResult[]>(query, [`%${clientName}%`]);
        return rows;
    }
}

export const chatRepository = new ChatRepository();
