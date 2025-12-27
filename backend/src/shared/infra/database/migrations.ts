/**
 * Database Migrations
 * 
 * Este arquivo contém todas as migrations do banco de dados.
 * Cada migration é executada em ordem e rastreada na tabela `migrations`.
 * Novas migrations devem ser adicionadas ao final do array.
 */

export interface Migration {
  version: number;
  name: string;
  sql: string;
}

export const migrations: Migration[] = [
  {
    version: 1,
    name: 'create_users_table',
    sql: `
      CREATE TABLE IF NOT EXISTS users (
        id INT PRIMARY KEY AUTO_INCREMENT,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        role ENUM('developer', 'support', 'admin') NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      );
    `,
  },
  {
    version: 2,
    name: 'create_clients_table',
    sql: `
      CREATE TABLE IF NOT EXISTS clients (
        id INT PRIMARY KEY AUTO_INCREMENT,
        name VARCHAR(255) NOT NULL,
        client_key VARCHAR(100) UNIQUE NOT NULL,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `,
  },
  {
    version: 3,
    name: 'create_reports_table',
    sql: `
      CREATE TABLE IF NOT EXISTS reports (
        id INT PRIMARY KEY AUTO_INCREMENT,
        name VARCHAR(255) NOT NULL UNIQUE,
        description TEXT,
        type ENUM('global', 'exclusive') NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_by INT,
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
      );
    `,
  },
  {
    version: 4,
    name: 'create_report_versions_table',
    sql: `
      CREATE TABLE IF NOT EXISTS report_versions (
        id INT PRIMARY KEY AUTO_INCREMENT,
        report_id INT NOT NULL,
        version_number INT NOT NULL,
        jrxml_path VARCHAR(500) NOT NULL,
        jasper_path VARCHAR(500),
        changelog TEXT NOT NULL,
        uploaded_by INT NOT NULL,
        uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (report_id) REFERENCES reports(id) ON DELETE CASCADE,
        FOREIGN KEY (uploaded_by) REFERENCES users(id),
        UNIQUE(report_id, version_number)
      );
    `,
  },
  {
    version: 5,
    name: 'create_report_client_assignments_table',
    sql: `
      CREATE TABLE IF NOT EXISTS report_client_assignments (
        id INT PRIMARY KEY AUTO_INCREMENT,
        report_id INT NOT NULL,
        client_id INT NOT NULL,
        FOREIGN KEY (report_id) REFERENCES reports(id) ON DELETE CASCADE,
        FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE,
        UNIQUE(report_id, client_id)
      );
    `,
  },
  {
    version: 6,
    name: 'create_deployments_table',
    sql: `
      CREATE TABLE IF NOT EXISTS deployments (
        id INT PRIMARY KEY AUTO_INCREMENT,
        client_id INT NOT NULL,
        report_id INT NOT NULL,
        version_id INT NOT NULL,
        is_override BOOLEAN DEFAULT FALSE,
        deployed_by INT NOT NULL,
        deployed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE,
        FOREIGN KEY (report_id) REFERENCES reports(id) ON DELETE CASCADE,
        FOREIGN KEY (version_id) REFERENCES report_versions(id) ON DELETE CASCADE,
        FOREIGN KEY (deployed_by) REFERENCES users(id),
        UNIQUE(client_id, report_id)
      );
    `,
  },
  {
    version: 7,
    name: 'create_global_deployments_table',
    sql: `
      CREATE TABLE IF NOT EXISTS global_deployments (
        id INT PRIMARY KEY AUTO_INCREMENT,
        report_id INT NOT NULL UNIQUE,
        version_id INT NOT NULL,
        deployed_by INT NOT NULL,
        deployed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (report_id) REFERENCES reports(id) ON DELETE CASCADE,
        FOREIGN KEY (version_id) REFERENCES report_versions(id) ON DELETE CASCADE,
        FOREIGN KEY (deployed_by) REFERENCES users(id)
      );
    `,
  },
  {
    version: 8,
    name: 'create_report_dependencies_table',
    sql: `
      CREATE TABLE IF NOT EXISTS report_dependencies (
        id INT PRIMARY KEY AUTO_INCREMENT,
        parent_report_id INT NOT NULL,
        dependency_type ENUM('subreport', 'image') NOT NULL,
        dependency_name VARCHAR(255) NOT NULL,
        file_path VARCHAR(500) NOT NULL,
        FOREIGN KEY (parent_report_id) REFERENCES reports(id) ON DELETE CASCADE
      );
    `,
  },
  {
    version: 9,
    name: 'create_audit_logs_table',
    sql: `
      CREATE TABLE IF NOT EXISTS audit_logs (
        id INT PRIMARY KEY AUTO_INCREMENT,
        user_id INT,
        action VARCHAR(100) NOT NULL,
        entity_type VARCHAR(50) NOT NULL,
        entity_id INT,
        details JSON,
        ip_address VARCHAR(45),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
        INDEX idx_audit_created_at (created_at),
        INDEX idx_audit_action (action),
        INDEX idx_audit_entity (entity_type, entity_id)
      );
    `,
  },
  // ========================================
  // ADICIONE NOVAS MIGRATIONS ABAIXO
  // ========================================
  {
    version: 10,
    name: 'create_report_files_table',
    sql: `
      CREATE TABLE IF NOT EXISTS report_files (
        id INT PRIMARY KEY AUTO_INCREMENT,
        version_id INT NOT NULL,
        file_type ENUM('jrxml', 'jasper', 'image', 'other') NOT NULL,
        file_name VARCHAR(255) NOT NULL,
        file_path VARCHAR(500) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (version_id) REFERENCES report_versions(id) ON DELETE CASCADE
      );
    `,
  },
  {
    version: 11,
    name: 'alter_version_number_to_varchar',
    sql: `
      ALTER TABLE report_versions 
      DROP INDEX report_id,
      MODIFY COLUMN version_number VARCHAR(20) NOT NULL,
      ADD UNIQUE INDEX report_version_unique (report_id, version_number);
    `,
  },
  {
    version: 12,
    name: 'make_jrxml_path_nullable',
    sql: `
      ALTER TABLE report_versions 
      MODIFY COLUMN jrxml_path VARCHAR(500) NULL;
    `,
  },
  {
    version: 13,
    name: 'add_login_field_to_users',
    sql: `
      ALTER TABLE users 
      ADD COLUMN login VARCHAR(100) UNIQUE AFTER name,
      ADD COLUMN is_active BOOLEAN DEFAULT TRUE AFTER role;
    `,
  },
  {
    version: 14,
    name: 'add_support_visible_to_reports',
    sql: `
      ALTER TABLE reports 
      ADD COLUMN support_visible BOOLEAN DEFAULT TRUE AFTER type;
    `,
  },
  {
    version: 15,
    name: 'create_arquivos_meta_table',
    sql: `
      CREATE TABLE IF NOT EXISTS arquivos_meta (
        id INT PRIMARY KEY AUTO_INCREMENT,
        file_name VARCHAR(255) NOT NULL,
        file_size BIGINT NOT NULL,
        mime_type VARCHAR(100) NOT NULL,
        uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_file_name (file_name)
      );
    `,
  },
  {
    version: 16,
    name: 'create_arquivos_data_table',
    sql: `
      CREATE TABLE IF NOT EXISTS arquivos_data (
        id INT PRIMARY KEY,
        file_content LONGBLOB NOT NULL,
        FOREIGN KEY (id) REFERENCES arquivos_meta(id) ON DELETE CASCADE
      );
    `,
  },
  {
    version: 17,
    name: 'update_report_files_add_arquivo_ref',
    sql: `
      ALTER TABLE report_files 
      ADD COLUMN arquivo_id INT NULL AFTER file_path,
      ADD COLUMN file_size BIGINT NULL AFTER arquivo_id,
      ADD COLUMN mime_type VARCHAR(100) NULL AFTER file_size,
      ADD FOREIGN KEY (arquivo_id) REFERENCES arquivos_meta(id) ON DELETE SET NULL;
    `,
  },
  {
    version: 18,
    name: 'update_report_dependencies_add_arquivo_ref',
    sql: `
      ALTER TABLE report_dependencies 
      ADD COLUMN arquivo_id INT NULL AFTER file_path,
      MODIFY COLUMN file_path VARCHAR(500) NULL,
      ADD FOREIGN KEY (arquivo_id) REFERENCES arquivos_meta(id) ON DELETE SET NULL;
    `,
  },
  {
    version: 19,
    name: 'make_report_files_file_path_nullable',
    sql: `
      ALTER TABLE report_files 
      MODIFY COLUMN file_path VARCHAR(500) NULL;
    `,
  },
  {
    version: 20,
    name: 'remove_unique_constraint_from_report_name',
    sql: `
      ALTER TABLE reports 
      DROP INDEX name;
    `,
  },
  {
    version: 21,
    name: 'add_client_extra_fields',
    sql: `
      ALTER TABLE clients 
      ADD COLUMN platform_type VARCHAR(50) NULL AFTER client_key,
      ADD COLUMN active_version VARCHAR(50) NULL AFTER platform_type,
      ADD COLUMN observations TEXT NULL AFTER active_version;
    `,
  },
  {
    version: 22,
    name: 'add_qa_role_to_users',
    sql: `
      ALTER TABLE users 
      MODIFY COLUMN role ENUM('developer', 'support', 'admin', 'qa') NOT NULL;
    `,
  },
  {
    version: 23,
    name: 'add_validation_status_to_report_versions',
    sql: `
      ALTER TABLE report_versions 
      ADD COLUMN validation_status ENUM('pending', 'approved') DEFAULT 'approved' AFTER changelog,
      ADD COLUMN validated_by INT NULL AFTER validation_status,
      ADD COLUMN validated_at TIMESTAMP NULL AFTER validated_by,
      ADD FOREIGN KEY (validated_by) REFERENCES users(id) ON DELETE SET NULL;
    `,
  },
  {
    version: 24,
    name: 'create_applications_table',
    sql: `
      CREATE TABLE IF NOT EXISTS applications (
        id INT PRIMARY KEY AUTO_INCREMENT,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        support_visible BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_by INT,
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
      );
    `,
  },
  {
    version: 25,
    name: 'create_application_versions_table',
    sql: `
      CREATE TABLE IF NOT EXISTS application_versions (
        id INT PRIMARY KEY AUTO_INCREMENT,
        application_id INT NOT NULL,
        version_number VARCHAR(20) NOT NULL,
        changelog TEXT NOT NULL,
        validation_status ENUM('pending', 'approved') DEFAULT 'approved',
        validated_by INT NULL,
        validated_at TIMESTAMP NULL,
        uploaded_by INT NOT NULL,
        uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
        FOREIGN KEY (uploaded_by) REFERENCES users(id),
        FOREIGN KEY (validated_by) REFERENCES users(id) ON DELETE SET NULL,
        UNIQUE(application_id, version_number)
      );
    `,
  },
  {
    version: 26,
    name: 'create_application_files_table',
    sql: `
      CREATE TABLE IF NOT EXISTS application_files (
        id INT PRIMARY KEY AUTO_INCREMENT,
        version_id INT NOT NULL,
        file_name VARCHAR(255) NOT NULL,
        file_path VARCHAR(500) NULL,
        arquivo_id INT NULL,
        file_size BIGINT NULL,
        mime_type VARCHAR(100) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (version_id) REFERENCES application_versions(id) ON DELETE CASCADE,
        FOREIGN KEY (arquivo_id) REFERENCES arquivos_meta(id) ON DELETE SET NULL
      );
    `,
  },
];

