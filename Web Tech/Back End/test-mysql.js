require('dotenv').config();

const mysql = require('mysql2/promise');

async function testMySQL() {
  let connection;
  try {
    console.log('🔄 Testing MySQL connection...');

    connection = await mysql.createConnection({
      host: 'localhost',
      port: 3306,
      user: 'root',
      password: '',
      database: 'Agriloan'
    });

    console.log('✅ Connected to MySQL successfully!');

    // Test query
    const [rows] = await connection.query('SELECT DATABASE() as db, USER() as user');
    console.log('📊 Database:', rows[0].db);
    console.log('👤 User:', rows[0].user);

    // Check tables
    const [tables] = await connection.query('SHOW TABLES');
    console.log('📋 Tables in database:', tables.map(t => Object.values(t)[0]));

    if (tables.length > 0) {
      // Check users table
      const [users] = await connection.query('SELECT COUNT(*) as count FROM users');
      console.log('👥 Users in database:', users[0].count);

      // Check loans table
      const [loans] = await connection.query('SELECT COUNT(*) as count FROM loans');
      console.log('💰 Loans in database:', loans[0].count);
    }

  } catch (error) {
    console.error('❌ MySQL connection failed:', error.message);

    if (error.code === 'ECONNREFUSED') {
      console.log('💡 MySQL server is not running. Please start MySQL service.');
    } else if (error.code === 'ER_BAD_DB_ERROR') {
      console.log('💡 Database "Agriloan" does not exist. Run the init script first.');
    } else if (error.code === 'ER_ACCESS_DENIED_ERROR') {
      console.log('💡 Access denied. Check username/password.');
    }
  } finally {
    if (connection) {
      await connection.end();
      console.log('🔌 Connection closed.');
    }
  }
}

testMySQL();