require('dotenv').config();

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');

async function main() {
  let connection;
  try {
    // Connect without specifying database to create it
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
    });

    await connection.query('CREATE DATABASE IF NOT EXISTS Agriloan');
    await connection.query('USE Agriloan');

    const schemaPath = path.resolve(__dirname, '../Database/schema.sql');
    const rawSchema = fs.readFileSync(schemaPath, 'utf8');
    // Strip single-line SQL comments before splitting into statements
    const schema = rawSchema
      .split(/\r?\n/)
      .filter(line => !line.trim().startsWith('--'))
      .join('\n');
    const statements = schema.split(';').map(stmt => stmt.trim()).filter(stmt => stmt.length > 0);
    for (const statement of statements) {
      if (statement.toUpperCase().startsWith('CREATE DATABASE') || statement.toUpperCase().startsWith('USE')) {
        continue; // Skip these as we already did them
      }
      await connection.query(statement);
    }

    // Ensure new columns exist on pre-existing `loans` table
    const [loanCols] = await connection.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'loans'`,
      [process.env.DB_NAME || 'Agriloan']
    );
    const existingLoanCols = new Set(loanCols.map(r => r.COLUMN_NAME));
    const loansMigrations = [
      ['application_ref_id', 'ADD COLUMN application_ref_id VARCHAR(40) UNIQUE AFTER id'],
      ['interest_rate', 'ADD COLUMN interest_rate DECIMAL(5,2) NULL DEFAULT NULL AFTER amount'],
      ['tenure_months', 'ADD COLUMN tenure_months INT NULL DEFAULT NULL AFTER interest_rate'],
      ['purpose', 'ADD COLUMN purpose TEXT NULL AFTER tenure_months'],
      ['updated_at', 'ADD COLUMN updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at'],
    ];
    for (const [colName, alterClause] of loansMigrations) {
      if (!existingLoanCols.has(colName)) {
        await connection.query(`ALTER TABLE loans ${alterClause}`);
      }
    }

    const defaultAdminPassword = await bcrypt.hash('admin123', 10);
    await connection.query(
      'INSERT IGNORE INTO admins (username, password) VALUES (?, ?)',
      ['admin', defaultAdminPassword]
    );

    console.log('✅ Database schema created or already exists.');
    console.log('✅ Admin user initialized: admin / admin123');
    process.exit(0);
  } catch (error) {
    console.error('❌ Failed to initialize database schema:', error);
    process.exit(1);
  } finally {
    if (connection) await connection.end();
  }
}

main();
