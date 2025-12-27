import bcrypt from 'bcryptjs';
import { db, initDatabase } from './shared/infra/database/db';
import { logger } from './shared/utils/logger';

const seed = async () => {
    try {
        // Initialize database (creates tables)
        await initDatabase();

        // Check if admin user already exists
        const [existing] = await db.query<{ id: number }[]>(
            'SELECT id FROM users WHERE email = ?',
            ['admin@example.com']
        );

        if (existing) {
            logger.info('Admin user already exists, skipping seed');
            return;
        }

        // Create admin user
        const passwordHash = await bcrypt.hash('admin123', 12);
        await db.query(
            `INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)`,
            ['Administrador', 'admin@example.com', passwordHash, 'admin']
        );
        logger.info('✅ Created admin user: admin@example.com / admin123');

        // Create developer user
        const devPasswordHash = await bcrypt.hash('dev123', 12);
        await db.query(
            `INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)`,
            ['Desenvolvedor', 'dev@example.com', devPasswordHash, 'developer']
        );
        logger.info('✅ Created developer user: dev@example.com / dev123');

        // Create support user
        const supportPasswordHash = await bcrypt.hash('suporte123', 12);
        await db.query(
            `INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)`,
            ['Suporte', 'suporte@example.com', supportPasswordHash, 'support']
        );
        logger.info('✅ Created support user: suporte@example.com / suporte123');

        // Create sample clients
        await db.query(
            `INSERT INTO clients (name, client_key) VALUES (?, ?)`,
            ['Cliente Teste 1', 'CLI-TEST001']
        );
        await db.query(
            `INSERT INTO clients (name, client_key) VALUES (?, ?)`,
            ['Cliente Teste 2', 'CLI-TEST002']
        );
        logger.info('✅ Created sample clients');

        logger.info('🎉 Seed completed successfully!');
    } catch (error) {
        logger.error('Seed failed:', error);
        throw error;
    } finally {
        process.exit(0);
    }
};

seed();
