const path = require('path');
const fs = require('fs');
const { Client } = require(path.join(__dirname, '../server/node_modules/pg'));

const connectionString = process.argv[2] || process.env.DATABASE_URL;

if (!connectionString) {
  console.error('Usage: node scripts/migrate_postgres.js <POSTGRES_CONNECTION_STRING>');
  console.error('Example: node scripts/migrate_postgres.js "postgres://postgres:password@host.example.com:5432/postgres"');
  process.exit(1);
}

// Clean leading slash if user pasted "/postgres://..."
const cleanUri = connectionString.replace(/^\/+/, '');

async function connectWithFallback(uri) {
  // First attempt with SSL
  try {
    const clientWithSsl = new Client({
      connectionString: uri,
      connectionTimeoutMillis: 10000,
      ssl: { rejectUnauthorized: false }
    });
    await clientWithSsl.connect();
    return clientWithSsl;
  } catch (sslErr) {
    if (sslErr.message && sslErr.message.includes('does not support SSL connections')) {
      console.log('  ℹ Server does not support SSL, reconnecting over plain TCP...');
      const clientPlain = new Client({
        connectionString: uri,
        connectionTimeoutMillis: 10000,
        ssl: false
      });
      await clientPlain.connect();
      return clientPlain;
    }
    throw sslErr;
  }
}

async function runMigration() {
  console.log('------------------------------------------------------------');
  console.log('FinTracker PostgreSQL Automated Migration & Verification');
  console.log('------------------------------------------------------------');
  console.log('Target URI:', cleanUri.replace(/:[^:@]+@/, ':****@'));

  let client;
  try {
    console.log('\n[1/4] Connecting to PostgreSQL database...');
    client = await connectWithFallback(cleanUri);
    console.log('✓ Successfully connected to PostgreSQL!');

    const versionRes = await client.query('SELECT version();');
    console.log('  Database version:', versionRes.rows[0].version);

    console.log('\n[2/4] Executing schema DDL (db/schema_postgres.sql)...');
    const schemaSql = fs.readFileSync(path.join(__dirname, '../db/schema_postgres.sql'), 'utf8');
    await client.query(schemaSql);
    console.log('✓ All 13 tables & indexes successfully created / verified!');

    console.log('\n[3/4] Seeding initial master data (db/seed_postgres.sql)...');
    const seedSql = fs.readFileSync(path.join(__dirname, '../db/seed_postgres.sql'), 'utf8');
    await client.query(seedSql);
    console.log('✓ Master lookup data & user records seeded!');

    console.log('\n[4/4] Verifying table inventory and row counts...');
    const tables = [
      'users',
      'expense_categories',
      'payment_methods',
      'bank_accounts',
      'expenses',
      'loans',
      'loan_repayments',
      'monthly_budgets',
      'savings_accounts',
      'bank_transactions',
      'email_notification_configs',
      'email_notification_logs',
      'user_documents'
    ];

    for (const t of tables) {
      const countRes = await client.query(`SELECT count(*)::int as count FROM ${t};`);
      console.log(`  - Table "${t}": ${countRes.rows[0].count} rows`);
    }

    console.log('\n============================================================');
    console.log('✓ MIGRATION COMPLETED SUCCESSFULLY!');
    console.log('============================================================');
  } catch (err) {
    console.error('\n❌ Migration failed:');
    console.error('Code:', err.code);
    console.error('Message:', err.message);
    if (err.detail) console.error('Detail:', err.detail);
    if (err.hint) console.error('Hint:', err.hint);
    process.exit(1);
  } finally {
    await client.end().catch(() => {});
  }
}

runMigration();
