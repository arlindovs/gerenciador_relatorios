import { db } from '../../../shared/infra/database/db';
import { ClientDTO, CreateClientDTO, UpdateClientDTO } from '../dtos';
import { ResultSetHeader } from 'mysql2';

interface ClientRow {
    id: number;
    name: string;
    client_key: string;
    platform_type: string | null;
    active_version: string | null;
    observations: string | null;
    is_active: boolean;
    created_at: Date;
}

export class ClientRepository {
    async create(data: CreateClientDTO & { clientKey: string }): Promise<ClientDTO> {
        const result = await db.query<ResultSetHeader>(
            `INSERT INTO clients (name, client_key, platform_type, active_version, observations) VALUES (?, ?, ?, ?, ?)`,
            [data.name, data.clientKey, data.platformType || null, data.activeVersion || null, data.observations || null]
        );

        return {
            id: (result as unknown as ResultSetHeader).insertId,
            name: data.name,
            clientKey: data.clientKey,
            platformType: data.platformType || null,
            activeVersion: data.activeVersion || null,
            observations: data.observations || null,
            isActive: true,
            createdAt: new Date(),
        };
    }

    async findById(id: number): Promise<ClientDTO | null> {
        const rows = await db.query<ClientRow[]>(
            'SELECT * FROM clients WHERE id = ?',
            [id]
        );

        if (!rows[0]) return null;

        return this.mapRowToDto(rows[0]);
    }

    async findByKey(clientKey: string): Promise<ClientDTO | null> {
        const rows = await db.query<ClientRow[]>(
            'SELECT * FROM clients WHERE client_key = ?',
            [clientKey]
        );

        if (!rows[0]) return null;

        return this.mapRowToDto(rows[0]);
    }

    async findAll(): Promise<ClientDTO[]> {
        const rows = await db.query<ClientRow[]>(
            'SELECT * FROM clients ORDER BY name ASC'
        );

        return rows.map(row => this.mapRowToDto(row));
    }

    async update(id: number, data: UpdateClientDTO): Promise<ClientDTO | null> {
        const updates: string[] = [];
        const values: unknown[] = [];

        if (data.name !== undefined) {
            updates.push('name = ?');
            values.push(data.name);
        }
        if (data.isActive !== undefined) {
            updates.push('is_active = ?');
            values.push(data.isActive);
        }
        if (data.platformType !== undefined) {
            updates.push('platform_type = ?');
            values.push(data.platformType);
        }
        if (data.activeVersion !== undefined) {
            updates.push('active_version = ?');
            values.push(data.activeVersion);
        }
        if (data.observations !== undefined) {
            updates.push('observations = ?');
            values.push(data.observations);
        }

        if (updates.length === 0) {
            return this.findById(id);
        }

        values.push(id);
        await db.query(
            `UPDATE clients SET ${updates.join(', ')} WHERE id = ?`,
            values
        );

        return this.findById(id);
    }

    async delete(id: number): Promise<void> {
        await db.query('UPDATE clients SET is_active = false WHERE id = ?', [id]);
    }

    private mapRowToDto(row: ClientRow): ClientDTO {
        return {
            id: row.id,
            name: row.name,
            clientKey: row.client_key,
            platformType: row.platform_type,
            activeVersion: row.active_version,
            observations: row.observations,
            isActive: row.is_active,
            createdAt: row.created_at,
        };
    }
}

export const clientRepository = new ClientRepository();
