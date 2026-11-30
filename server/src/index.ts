import app from './app';
import { ENV } from './config/env';
import { initializeDatabase } from './config/db';
import { startPushCronRunner } from './services/pushNotificationService';
import { startEmailCronRunner } from './services/emailService';

async function startServer() {
  console.log('🚀 Starting Personal Daily Expense Manager & Debt Tracker API Server...');

  // Initialize Zoophost PostgreSQL Database (MSSQL disabled)
  await initializeDatabase();

  // Start background push notification scheduler
  startPushCronRunner();

  // Start background email notification scheduler (Daily Digest & EMI Reminders)
  startEmailCronRunner();

  app.listen(ENV.PORT, () => {
    console.log(`\n============================================================`);
    console.log(`✨ Server listening on http://localhost:${ENV.PORT}`);
    console.log(`📊 API endpoints available at http://localhost:${ENV.PORT}/api`);
    console.log(`🏥 Health check at http://localhost:${ENV.PORT}/api/health`);
    console.log(`============================================================\n`);
  });
}

startServer().catch(err => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
