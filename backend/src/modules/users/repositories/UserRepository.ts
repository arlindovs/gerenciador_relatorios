import { db } from '../../../shared/infra/database/db';
import { CreateUserDTO, UpdateUserDTO, UserDTO } from '../dtos';
import { ResultSetHeader } from 'mysql2';

interface UserRow {
    id: number;
    name: string;
    login: string | null;
    email: string;
    password_hash: string;
    role: 'developer' | 'support' | 'admin';
    is_active: boolean;
    created_at: Date;
}

export class UserRepository {
    async findByEmail(email: string): Promise<UserRow | null> {
        const rows = await db.query<UserRow[]>(
            'SELECT * FROM users WHERE email = ?',
            [email]
        );
        return rows[0] || null;
    }

    async findByLogin(login: string): Promise<UserRow | null> {
        const rows = await db.query<UserRow[]>(
            'SELECT * FROM users WHERE login = ?',
            [login]
        );
        return rows[0] || null;
    }

    async findByIdentifier(identifier: string): Promise<UserRow | null> {
        // Try to find by email or login
        const rows = await db.query<UserRow[]>(
            'SELECT * FROM users WHERE email = ? OR login = ?',
            [identifier, identifier]
        );
        return rows[0] || null;
    }

    async findById(id: number): Promise<UserDTO | null> {
        const rows = await db.query<UserRow[]>(
            'SELECT id, name, login, email, role, is_active, created_at FROM users WHERE id = ?',
            [id]
        );
        if (!rows[0]) return null;

        return {
            id: rows[0].id,
            name: rows[0].name,
            login: rows[0].login,
            email: rows[0].email,
            role: rows[0].role,
            isActive: rows[0].is_active ?? true,
            createdAt: rows[0].created_at,
        };
    }

    async create(data: CreateUserDTO & { passwordHash: string }): Promise<UserDTO> {
        const result = await db.query<ResultSetHeader>(
            `INSERT INTO users (name, login, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, ?, TRUE)`,
            [data.name, data.login, data.email, data.passwordHash, data.role]
        );

        return {
            id: (result as unknown as ResultSetHeader).insertId,
            name: data.name,
            login: data.login,
            email: data.email,
            role: data.role,
            isActive: true,
            createdAt: new Date(),
        };
    }

    async update(id: number, data: UpdateUserDTO & { passwordHash?: string }): Promise<UserDTO | null> {
        const updates: string[] = [];
        const values: unknown[] = [];

        if (data.name !== undefined) {
            updates.push('name = ?');
            values.push(data.name);
        }
        if (data.login !== undefined) {
            updates.push('login = ?');
            values.push(data.login);
        }
        if (data.email !== undefined) {
            updates.push('email = ?');
            values.push(data.email);
        }
        if (data.passwordHash !== undefined) {
            updates.push('password_hash = ?');
            values.push(data.passwordHash);
        }
        if (data.role !== undefined) {
            updates.push('role = ?');
            values.push(data.role);
        }
        if (data.isActive !== undefined) {
            updates.push('is_active = ?');
            values.push(data.isActive);
        }

        if (updates.length === 0) {
            return this.findById(id);
        }

        values.push(id);
        await db.query(
            `UPDATE users SET ${updates.join(', ')} WHERE id = ?`,
            values
        );

        return this.findById(id);
    }

    async delete(id: number): Promise<void> {
        await db.query('DELETE FROM users WHERE id = ?', [id]);
    }

    async findAll(): Promise<UserDTO[]> {
        const rows = await db.query<UserRow[]>(
            'SELECT id, name, login, email, role, is_active, created_at FROM users ORDER BY created_at DESC'
        );

        return rows.map(row => ({
            id: row.id,
            name: row.name,
            login: row.login,
            email: row.email,
            role: row.role,
            isActive: row.is_active ?? true,
            createdAt: row.created_at,
        }));
    }

    async updatePasswordById(id: number, passwordHash: string): Promise<void> {
        await db.query(
            'UPDATE users SET password_hash = ? WHERE id = ?',
            [passwordHash, id]
        );
    }

    async getPasswordHashById(id: number): Promise<string | null> {
        const rows = await db.query<{ password_hash: string }[]>(
            'SELECT password_hash FROM users WHERE id = ?',
            [id]
        );
        return rows[0]?.password_hash || null;
    }

    async getPasswordHash(identifier: string): Promise<string | null> {
        const rows = await db.query<{ password_hash: string }[]>(
            'SELECT password_hash FROM users WHERE email = ? OR login = ?',
            [identifier, identifier]
        );
        return rows[0]?.password_hash || null;
    }

    async emailExists(email: string, excludeId?: number): Promise<boolean> {
        const query = excludeId
            ? 'SELECT COUNT(*) as count FROM users WHERE email = ? AND id != ?'
            : 'SELECT COUNT(*) as count FROM users WHERE email = ?';
        const params = excludeId ? [email, excludeId] : [email];
        const rows = await db.query<{ count: number }[]>(query, params);
        return rows[0].count > 0;
    }

    async loginExists(login: string, excludeId?: number): Promise<boolean> {
        const query = excludeId
            ? 'SELECT COUNT(*) as count FROM users WHERE login = ? AND id != ?'
            : 'SELECT COUNT(*) as count FROM users WHERE login = ?';
        const params = excludeId ? [login, excludeId] : [login];
        const rows = await db.query<{ count: number }[]>(query, params);
        return rows[0].count > 0;
    }
}

export const userRepository = new UserRepository();
