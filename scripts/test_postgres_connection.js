const path = require('path');
const { Client } = require(path.join(__dirname, '../server/node_modules/pg'));

const connectionString = 'postgres://postgres:B44eE1ImnPe14r3shfqwyedvsHtRz6E7nKgaCGXzDaYdbxhIBWmKpENC0cB4KQhE@fq9ijrut6wm0glockuzgvuyr:5432/postgres';

async function testConnection() {
  console.log('Testing connection to:', connectionString.replace(/:[^:@]+@/, ':****@'));
  const client = new Client({
    connectionString,
    connectionTimeoutMillis: 5000,
    ssl: { rejectUnauthorized: false }
  });

  try {
    await client.connect();
    console.log('Successfully connected to PostgreSQL!');
    const res = await client.query('SELECT version();');
    console.log('PostgreSQL Version:', res.rows[0].version);
    await client.end();
  } catch (err) {
    console.error('Connection failed:');
    console.error('Code:', err.code);
    console.error('Message:', err.message);
  }
}

testConnection();
