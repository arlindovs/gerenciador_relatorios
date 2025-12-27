import mysql from 'mysql2/promise';
import { env } from '../../../config/env';
import { logger } from '../../utils/logger';
import { migrations, Migration } from './migrations';

const pool = mysql.createPool({
  host: env.MYSQL_HOST,
  user: env.MYSQL_USER,
  password: env.MYSQL_PASSWORD,
  database: env.MYSQL_DATABASE,
  port: parseInt(env.MYSQL_PORT, 10),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

export const db = {
  query: async <T>(sql: string, params?: unknown[]): Promise<T> => {
    const [rows] = await pool.execute(sql, params);
    return rows as T;
  },

  getConnection: async () => {
    return pool.getConnection();
  },

  transaction: async <T>(callback: (connection: mysql.PoolConnection) => Promise<T>): Promise<T> => {
    const connection = await pool.getConnection();
    await connection.beginTransaction();

    try {
      const result = await callback(connection);
      await connection.commit();
      return result;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  close: async () => {
    await pool.end();
  }
};

/**
 * Inicializa o banco de dados e executa as migrations pendentes
 */
export const initDatabase = async (): Promise<void> => {
  try {
    // Test connection
    await pool.query('SELECT 1');
    logger.info('✅ Database connected successfully');

    // Run migrations
    await runMigrations();
  } catch (error) {
    logger.error('❌ Database connection failed:', error);
    throw error;
  }
};

/**
 * Executa as migrations pendentes
 */
const runMigrations = async (): Promise<void> => {
  // Criar tabela de controle de migrations se não existir
  await pool.query(`
    CREATE TABLE IF NOT EXISTS migrations (
      id INT PRIMARY KEY AUTO_INCREMENT,
      version INT NOT NULL UNIQUE,
      name VARCHAR(255) NOT NULL,
      executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Buscar migrations já executadas
  const [executedRows] = await pool.query<mysql.RowDataPacket[]>(
    'SELECT version FROM migrations ORDER BY version'
  );
  const executedVersions = new Set(executedRows.map((row) => row.version));

  // Filtrar migrations pendentes
  const pendingMigrations = migrations.filter(
    (m) => !executedVersions.has(m.version)
  );

  if (pendingMigrations.length === 0) {
    logger.info('✅ Database is up to date (no pending migrations)');
    return;
  }

  logger.info(`📦 Running ${pendingMigrations.length} pending migration(s)...`);

  // Executar migrations pendentes em ordem
  for (const migration of pendingMigrations) {
    try {
      logger.info(`  → Running migration ${migration.version}: ${migration.name}`);

      // Executar SQL da migration
      await pool.query(migration.sql);

      // Registrar migration executada
      await pool.query(
        'INSERT INTO migrations (version, name) VALUES (?, ?)',
        [migration.version, migration.name]
      );

      logger.info(`  ✓ Migration ${migration.version} completed`);
    } catch (error) {
      logger.error(`  ✗ Migration ${migration.version} failed:`, error);
      throw new Error(`Migration ${migration.version} (${migration.name}) failed: ${error}`);
    }
  }

  logger.info('✅ All migrations executed successfully');
};

/**
 * Retorna o status das migrations
 */
export const getMigrationStatus = async (): Promise<{
  executed: number[];
  pending: Migration[];
}> => {
  const [executedRows] = await pool.query<mysql.RowDataPacket[]>(
    'SELECT version FROM migrations ORDER BY version'
  );
  const executedVersions = executedRows.map((row) => row.version as number);
  const executedSet = new Set(executedVersions);

  const pending = migrations.filter((m) => !executedSet.has(m.version));

  return {
    executed: executedVersions,
    pending,
  };
};
