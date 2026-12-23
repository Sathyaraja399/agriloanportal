require('dotenv').config();

const fs = require('fs');
const path = require('path');
const db = require('./db');
const bcrypt = require('bcrypt');

async function loadSampleData() {
  try {
    console.log('🔄 Loading sample data...');

    // Update users with simple passwords
    const users = [
      { id: 1, name: 'salini', mobile: '6380031132', password: 'pass123' },
      { id: 2, name: 'Vaishnavi C', mobile: '8428452946', password: 'pass123' }
    ];

    for (const user of users) {
      const hashedPassword = await bcrypt.hash(user.password, 10);
      await db.query(
        'UPDATE users SET name = ?, password = ? WHERE mobile = ?',
        [user.name, hashedPassword, user.mobile]
      );
    }
    console.log(`✅ Updated ${users.length} users (password: pass123)`);

    console.log('✅ Sample data loaded successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Failed to load sample data:', error);
    process.exit(1);
  }
}

loadSampleData();