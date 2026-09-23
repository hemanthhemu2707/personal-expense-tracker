const express = require('express');
const cors = require('cors');
const sql = require('mssql');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

// MonsterASP MSSQL Configuration
const dbConfig = {
  server: 'db68614.public.databaseasp.net',
  port: 1433,
  database: 'db68614',
  user: 'db68614',
  password: 'W13#/\\Nk7x2N=',
  options: {
    encrypt: true,
    trustServerCertificate: true,
    enableArithAbort: true
  },
  connectionTimeout: 15000,
  requestTimeout: 15000
};

let pool = null;
let isDbConnected = false;

// Fallback in-memory storage if DB connection is unavailable
let memTransactions = [
  { id: 1, title: 'Grocery Store', category: 'Food & Dining', icon: 'fa-utensils', bg: 'rgba(248, 113, 113, 0.2)', color: '#f87171', amount: 845.00, type: 'Expense', month: 9, year: 2026, date: '23 Sep' },
  { id: 2, title: 'Monthly Salary', category: 'Salary & Bonus', icon: 'fa-money-bill-wave', bg: 'rgba(52, 211, 153, 0.2)', color: '#34d399', amount: 65000.00, type: 'Income', month: 9, year: 2026, date: '01 Sep' },
  { id: 3, title: 'Gasoline Refill', category: 'Transport & Gas', icon: 'fa-gas-pump', bg: 'rgba(251, 191, 36, 0.2)', color: '#fbbf24', amount: 450.00, type: 'Expense', month: 9, year: 2026, date: '21 Sep' },
  { id: 4, title: 'Electricity & Wifi', category: 'Bills & Utilities', icon: 'fa-bolt', bg: 'rgba(129, 140, 248, 0.2)', color: '#818cf8', amount: 2400.00, type: 'Expense', month: 9, year: 2026, date: '10 Sep' }
];

let memCategories = [
  { id: 1, name: 'Food & Dining', icon: 'fa-utensils', color: '#f87171', bg: 'rgba(248, 113, 113, 0.2)', type: 'Expense' },
  { id: 2, name: 'Transport & Gas', icon: 'fa-gas-pump', color: '#fbbf24', bg: 'rgba(251, 191, 36, 0.2)', type: 'Expense' },
  { id: 3, name: 'Shopping & Tech', icon: 'fa-bag-handle', color: '#c084fc', bg: 'rgba(192, 132, 252, 0.2)', type: 'Expense' },
  { id: 4, name: 'Bills & Utilities', icon: 'fa-bolt', color: '#818cf8', bg: 'rgba(129, 140, 248, 0.2)', type: 'Expense' },
  { id: 5, name: 'Salary & Bonus', icon: 'fa-money-bill-wave', color: '#34d399', bg: 'rgba(52, 211, 153, 0.2)', type: 'Income' }
];

let memLoans = [
  { id: 1, title: 'Education Loan (SBI)', type: 'Bank Loan', totalAmount: 25000.00, monthlyEMI: 5200.00, outstandingBalance: 19800.00, dueDate: '5th of month', isPaidThisMonth: false, icon: 'fa-graduation-cap', color: '#6366f1', bg: 'rgba(99, 102, 241, 0.2)' },
  { id: 2, title: 'HDFC Credit Card', type: 'Credit Card', totalAmount: 18500.00, monthlyEMI: 0, outstandingBalance: 14200.00, dueDate: '15th of month', isPaidThisMonth: true, icon: 'fa-credit-card', color: '#ec4899', bg: 'rgba(236, 72, 153, 0.2)' },
  { id: 3, title: 'Lent to Rahul', type: 'Lent to Friend', totalAmount: 5000.00, monthlyEMI: 0, outstandingBalance: 3500.00, dueDate: 'End of month', isPaidThisMonth: false, icon: 'fa-hand-holding-dollar', color: '#10b981', bg: 'rgba(16, 185, 129, 0.2)' },
  { id: 4, title: 'Borrowed from Priya', type: 'Borrowed from Friend', totalAmount: 2000.00, monthlyEMI: 0, outstandingBalance: 2000.00, dueDate: '10th of month', isPaidThisMonth: false, icon: 'fa-hand-holding-hand', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.2)' }
];

let memIncome = [
  { id: 1, title: 'Primary Salary', amount: 65000.00, expectedWindow: '1st - 5th of month', isCreditedThisMonth: true, icon: 'fa-briefcase', color: '#34d399', bg: 'rgba(52, 211, 153, 0.2)' },
  { id: 2, title: 'Freelance Work', amount: 15000.00, expectedWindow: '15th - 20th of month', isCreditedThisMonth: false, icon: 'fa-laptop-code', color: '#818cf8', bg: 'rgba(129, 140, 248, 0.2)' }
];

let memVault = [
  { id: 1, key: 'Aadhaar Number', value: '5432-8765-1092' },
  { id: 2, key: 'PAN Card', value: 'ABCDE1234F' },
  { id: 3, key: 'Emergency Phone', value: '+91 9876543210' }
];

async function initDB() {
  try {
    pool = await sql.connect(dbConfig);
    isDbConnected = true;
    console.log('✅ Connected successfully to MonsterASP MSSQL Server:', dbConfig.server);

    // Auto-create MSSQL Database Tables
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Categories')
      BEGIN
        CREATE TABLE Categories (
          CategoryID INT IDENTITY(1,1) PRIMARY KEY,
          Name NVARCHAR(100) NOT NULL,
          Icon NVARCHAR(50),
          ColorHex NVARCHAR(20),
          Type NVARCHAR(20)
        );
      END

      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Transactions')
      BEGIN
        CREATE TABLE Transactions (
          TransactionID INT IDENTITY(1,1) PRIMARY KEY,
          Title NVARCHAR(200) NOT NULL,
          Amount DECIMAL(18, 2) NOT NULL,
          Type NVARCHAR(20) NOT NULL,
          CategoryName NVARCHAR(100),
          MonthVal INT,
          YearVal INT,
          DateStr NVARCHAR(50),
          CreatedAt DATETIME DEFAULT GETDATE()
        );
      END

      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'LoansAndDebts')
      BEGIN
        CREATE TABLE LoansAndDebts (
          LoanID INT IDENTITY(1,1) PRIMARY KEY,
          Title NVARCHAR(200) NOT NULL,
          Type NVARCHAR(100) NOT NULL,
          TotalAmount DECIMAL(18, 2),
          MonthlyEMI DECIMAL(18, 2),
          OutstandingBalance DECIMAL(18, 2),
          DueDate NVARCHAR(100),
          IsPaidThisMonth BIT DEFAULT 0
        );
      END

      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'IncomeSources')
      BEGIN
        CREATE TABLE IncomeSources (
          IncomeID INT IDENTITY(1,1) PRIMARY KEY,
          Title NVARCHAR(200) NOT NULL,
          Amount DECIMAL(18, 2) NOT NULL,
          ExpectedWindow NVARCHAR(100),
          IsCreditedThisMonth BIT DEFAULT 0
        );
      END

      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'PersonalVault')
      BEGIN
        CREATE TABLE PersonalVault (
          VaultID INT IDENTITY(1,1) PRIMARY KEY,
          DetailKey NVARCHAR(100) NOT NULL,
          DetailValue NVARCHAR(500) NOT NULL
        );
      END

      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'PushSubscriptions')
      BEGIN
        CREATE TABLE PushSubscriptions (
          SubscriptionID INT IDENTITY(1,1) PRIMARY KEY,
          Endpoint NVARCHAR(MAX) NOT NULL,
          P256dh NVARCHAR(MAX),
          Auth NVARCHAR(MAX),
          CreatedAt DATETIME DEFAULT GETDATE()
        );
      END
    `);
    console.log('✅ MSSQL Database Schema Initialized');
  } catch (err) {
    console.log('⚠️ MSSQL Remote Connection Notice:', err.message);
    isDbConnected = false;
  }
}

initDB();

// API ROUTES

// Health & Status
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    database: isDbConnected ? 'MonsterASP MSSQL Connected' : 'In-Memory Engine (MSSQL Offline)',
    serverTime: new Date().toISOString()
  });
});

// Transactions
app.get('/api/transactions', async (req, res) => {
  if (isDbConnected && pool) {
    try {
      const result = await pool.request().query('SELECT * FROM Transactions ORDER BY TransactionID DESC');
      return res.json(result.recordset);
    } catch (e) { console.error(e); }
  }
  res.json(memTransactions);
});

app.post('/api/transactions', async (req, res) => {
  const { title, amount, type, category, month, year, date } = req.body;
  const newTx = {
    id: Date.now(),
    title: title || 'Expense Entry',
    amount: parseFloat(amount) || 0,
    type: type || 'Expense',
    category: category || 'General',
    month: parseInt(month) || (new Date().getMonth() + 1),
    year: parseInt(year) || new Date().getFullYear(),
    date: date || 'Today'
  };

  if (isDbConnected && pool) {
    try {
      await pool.request()
        .input('Title', sql.NVarChar, newTx.title)
        .input('Amount', sql.Decimal(18, 2), newTx.amount)
        .input('Type', sql.NVarChar, newTx.type)
        .input('CategoryName', sql.NVarChar, newTx.category)
        .input('MonthVal', sql.Int, newTx.month)
        .input('YearVal', sql.Int, newTx.year)
        .input('DateStr', sql.NVarChar, newTx.date)
        .query('INSERT INTO Transactions (Title, Amount, Type, CategoryName, MonthVal, YearVal, DateStr) VALUES (@Title, @Amount, @Type, @CategoryName, @MonthVal, @YearVal, @DateStr)');
    } catch (e) { console.error(e); }
  }

  memTransactions.unshift(newTx);
  res.json({ success: true, data: newTx });
});

app.delete('/api/transactions/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  if (isDbConnected && pool) {
    try {
      await pool.request().input('ID', sql.Int, id).query('DELETE FROM Transactions WHERE TransactionID = @ID');
    } catch (e) { console.error(e); }
  }
  memTransactions = memTransactions.filter(t => t.id !== id);
  res.json({ success: true });
});

// Categories
app.get('/api/categories', async (req, res) => {
  if (isDbConnected && pool) {
    try {
      const result = await pool.request().query('SELECT * FROM Categories');
      if (result.recordset.length > 0) return res.json(result.recordset);
    } catch (e) { console.error(e); }
  }
  res.json(memCategories);
});

app.post('/api/categories', async (req, res) => {
  const { name, type } = req.body;
  const newCat = {
    id: Date.now(),
    name: name,
    type: type || 'Expense',
    icon: 'fa-shapes',
    color: '#6366f1',
    bg: 'rgba(99, 102, 241, 0.2)'
  };
  memCategories.push(newCat);
  res.json({ success: true, data: newCat });
});

// Loans & Debts
app.get('/api/loans', async (req, res) => {
  if (isDbConnected && pool) {
    try {
      const result = await pool.request().query('SELECT * FROM LoansAndDebts');
      if (result.recordset.length > 0) return res.json(result.recordset);
    } catch (e) { console.error(e); }
  }
  res.json(memLoans);
});

app.post('/api/loans', async (req, res) => {
  const { title, type, totalAmount, monthlyEMI, outstandingBalance, dueDate } = req.body;
  const newLoan = {
    id: Date.now(),
    title: title,
    type: type,
    totalAmount: parseFloat(totalAmount) || 0,
    monthlyEMI: parseFloat(monthlyEMI) || 0,
    outstandingBalance: parseFloat(outstandingBalance) || parseFloat(totalAmount) || 0,
    dueDate: dueDate || '5th of month',
    isPaidThisMonth: false,
    icon: 'fa-building-columns',
    color: '#6366f1',
    bg: 'rgba(99, 102, 241, 0.2)'
  };
  memLoans.push(newLoan);
  res.json({ success: true, data: newLoan });
});

app.post('/api/loans/:id/pay-emi', (req, res) => {
  const id = parseInt(req.params.id);
  const loan = memLoans.find(l => l.id == id);
  if (loan) {
    loan.isPaidThisMonth = true;
    loan.outstandingBalance = Math.max(0, loan.outstandingBalance - loan.monthlyEMI);
    
    // Auto add expense transaction
    memTransactions.unshift({
      id: Date.now(),
      title: `EMI: ${loan.title}`,
      category: 'Bills & Utilities',
      icon: 'fa-receipt',
      bg: 'rgba(99,102,241,0.2)',
      color: '#6366f1',
      amount: loan.monthlyEMI,
      type: 'Expense',
      month: new Date().getMonth() + 1,
      year: new Date().getFullYear(),
      date: 'Today'
    });
  }
  res.json({ success: true, data: loan });
});

// Income Sources
app.get('/api/income-sources', async (req, res) => {
  res.json(memIncome);
});

app.post('/api/income-sources', (req, res) => {
  const { title, amount, expectedWindow } = req.body;
  const newInc = {
    id: Date.now(),
    title: title,
    amount: parseFloat(amount) || 0,
    expectedWindow: expectedWindow || '1st - 5th of month',
    isCreditedThisMonth: false,
    icon: 'fa-briefcase',
    color: '#34d399',
    bg: 'rgba(52, 211, 153, 0.2)'
  };
  memIncome.push(newInc);
  res.json({ success: true, data: newInc });
});

app.post('/api/income-sources/:id/confirm', (req, res) => {
  const id = parseInt(req.params.id);
  const inc = memIncome.find(i => i.id == id);
  if (inc) {
    inc.isCreditedThisMonth = true;
    memTransactions.unshift({
      id: Date.now(),
      title: `Salary: ${inc.title}`,
      category: 'Salary & Bonus',
      icon: 'fa-briefcase',
      bg: 'rgba(52,211,153,0.2)',
      color: '#34d399',
      amount: inc.amount,
      type: 'Income',
      month: new Date().getMonth() + 1,
      year: new Date().getFullYear(),
      date: 'Today'
    });
  }
  res.json({ success: true, data: inc });
});

// Vault
app.get('/api/vault', (req, res) => res.json(memVault));
app.post('/api/vault', (req, res) => {
  const { key, value } = req.body;
  const newItem = { id: Date.now(), key, value };
  memVault.push(newItem);
  res.json({ success: true, data: newItem });
});
app.delete('/api/vault/:id', (req, res) => {
  memVault = memVault.filter(v => v.id != req.params.id);
  res.json({ success: true });
});

const webpush = require('web-push');

// Permanent Static VAPID Keys for Apple APNs & Web Push (Never resets on serverless restarts)
const vapidKeys = {
  publicKey: process.env.VAPID_PUBLIC_KEY || 'BGE1O3V2cbROX7KC4cEfZgdtbXMwvB7OxtAy3r5DS5n1nCkKjC85f-64HGi3q_FGRSeHOePhUvumvwW7GqLvrnc',
  privateKey: process.env.VAPID_PRIVATE_KEY || 'mxtHDzX1fD0J0XcOZ7BSgrrSCzqRn4wWeuy8ujYAnMM'
};

try {
  webpush.setVapidDetails(
    'mailto:hemanth944821@gmail.com',
    vapidKeys.publicKey,
    vapidKeys.privateKey
  );
} catch(e) {
  console.log('webpush details set notice:', e);
}

let pushSubscriptions = [];

// Get VAPID Public Key for client browser PushManager subscription
app.get('/api/push/vapid-public-key', (req, res) => {
  res.json({ publicKey: vapidKeys.publicKey });
});

// Save client Push Subscription (Memory + MonsterASP MSSQL DB)
app.post('/api/push/subscribe', async (req, res) => {
  const subscription = req.body;
  if (subscription && subscription.endpoint) {
    const exists = pushSubscriptions.some(s => s.endpoint === subscription.endpoint);
    if (!exists) {
      pushSubscriptions.push(subscription);
    }

    if (isDbConnected && pool) {
      try {
        const p256dh = subscription.keys ? subscription.keys.p256dh : '';
        const auth = subscription.keys ? subscription.keys.auth : '';
        await pool.request()
          .input('Endpoint', sql.NVarChar, subscription.endpoint)
          .input('P256dh', sql.NVarChar, p256dh)
          .input('Auth', sql.NVarChar, auth)
          .query(`
            IF NOT EXISTS (SELECT * FROM PushSubscriptions WHERE Endpoint = @Endpoint)
            BEGIN
              INSERT INTO PushSubscriptions (Endpoint, P256dh, Auth) VALUES (@Endpoint, @P256dh, @Auth);
            END
          `);
      } catch(e) {
        console.log('MSSQL push sub save notice:', e.message);
      }
    }
    res.status(201).json({ success: true, count: pushSubscriptions.length });
  } else {
    res.status(400).json({ error: 'Invalid subscription object' });
  }
});

// Global Broadcast Notifications Store
let memNotifications = [
  {
    id: 1,
    title: 'System Initialized',
    body: 'Personal Expense Tracker connected to MonsterASP MSSQL.',
    timestamp: Date.now() - 300000,
    sender: 'System'
  }
];

const pushOptions = {
  headers: {
    'apns-push-type': 'alert',
    'apns-priority': '10',
    'apns-expiration': '0'
  },
  TTL: 86400,
  urgency: 'high'
};

// Vercel 24/7 Cloud Background Push Cron Endpoint (Runs automatically every minute)
app.all('/api/push/cron', async (req, res) => {
  const pushPayload = JSON.stringify({
    title: '🔔 Expense Tracker Reminder',
    body: 'Daily Expense Alert: Log your daily entries & review your budget status!',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    timestamp: Date.now(),
    url: '/'
  });

  let allSubs = [...pushSubscriptions];

  if (isDbConnected && pool) {
    try {
      const result = await pool.request().query('SELECT Endpoint, P256dh, Auth FROM PushSubscriptions');
      result.recordset.forEach(row => {
        if (!allSubs.some(s => s.endpoint === row.Endpoint)) {
          allSubs.push({
            endpoint: row.Endpoint,
            keys: {
              p256dh: row.P256dh,
              auth: row.Auth
            }
          });
        }
      });
    } catch(e) {
      console.log('MSSQL fetch push subs notice:', e.message);
    }
  }

  if (allSubs.length === 0) {
    return res.json({ success: false, message: 'No registered push devices in DB yet.' });
  }

  let sentCount = 0;
  let failures = [];

  const promises = allSubs.map(sub => {
    return webpush.sendNotification(sub, pushPayload, pushOptions)
      .then(() => { sentCount++; })
      .catch(err => {
        failures.push({
          endpoint: sub.endpoint.substring(0, 30) + '...',
          error: err.message || err.statusCode
        });
      });
  });

  await Promise.all(promises);

  res.json({
    success: sentCount > 0,
    message: `Vercel 24/7 Cloud Cron executed. Sent push to ${sentCount}/${allSubs.length} device(s).`,
    sentCount,
    totalSubs: allSubs.length,
    failures
  });
});

// Direct Diagnostic iOS Push Test Endpoint
app.post('/api/push/test', async (req, res) => {
  const pushPayload = JSON.stringify({
    title: '🍎 Apple Lock Screen Push Test',
    body: 'If you see this notification on your iPhone Lock Screen while the app is CLOSED, 24/7 Push is working perfectly!',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    timestamp: Date.now(),
    url: '/'
  });

  let allSubs = [...pushSubscriptions];

  if (isDbConnected && pool) {
    try {
      const result = await pool.request().query('SELECT Endpoint, P256dh, Auth FROM PushSubscriptions');
      result.recordset.forEach(row => {
        if (!allSubs.some(s => s.endpoint === row.Endpoint)) {
          allSubs.push({
            endpoint: row.Endpoint,
            keys: {
              p256dh: row.P256dh,
              auth: row.Auth
            }
          });
        }
      });
    } catch(e) {
      console.log('MSSQL fetch push subs notice:', e.message);
    }
  }

  if (allSubs.length === 0) {
    return res.json({
      success: false,
      message: 'No active push subscriptions found on server. Please click "Enable Push Notifications" in the app profile first.',
      subCount: 0
    });
  }

  let successCount = 0;
  let failures = [];

  const promises = allSubs.map(sub => {
    return webpush.sendNotification(sub, pushPayload, pushOptions)
      .then(resVal => {
        successCount++;
        return { status: resVal.statusCode || 201 };
      })
      .catch(err => {
        failures.push({
          status: err.statusCode || 500,
          endpoint: sub.endpoint.substring(0, 30) + '...',
          message: err.message
        });
      });
  });

  await Promise.all(promises);

  res.json({
    success: successCount > 0,
    message: `Test Push sent to ${allSubs.length} registered device(s). Sent: ${successCount}, Failed: ${failures.length}`,
    subCount: allSubs.length,
    successCount,
    failures
  });
});

// Broadcast notification to all connected systems & iPhone Lock Screens
app.post('/api/notifications/broadcast', async (req, res) => {
  const { title, body, sender } = req.body;
  const newNotif = {
    id: Date.now(),
    title: title || 'Global Alert',
    body: body || 'Broadcast message received from server.',
    timestamp: Date.now(),
    sender: sender || 'User'
  };
  memNotifications.push(newNotif);
  if (memNotifications.length > 50) {
    memNotifications.shift();
  }

  // Send real Web Push payload to all registered Service Workers (iPhone lock screens & desktop OS)
  const pushPayload = JSON.stringify({
    title: newNotif.title,
    body: newNotif.body,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    timestamp: newNotif.timestamp
  });

  // Combine memory + MSSQL database subscriptions
  let allSubs = [...pushSubscriptions];

  if (isDbConnected && pool) {
    try {
      const result = await pool.request().query('SELECT Endpoint, P256dh, Auth FROM PushSubscriptions');
      result.recordset.forEach(row => {
        if (!allSubs.some(s => s.endpoint === row.Endpoint)) {
          allSubs.push({
            endpoint: row.Endpoint,
            keys: {
              p256dh: row.P256dh,
              auth: row.Auth
            }
          });
        }
      });
    } catch(e) {
      console.log('MSSQL fetch push subs notice:', e.message);
    }
  }

  allSubs.forEach(sub => {
    webpush.sendNotification(sub, pushPayload, pushOptions).catch(err => {
      console.log('Web push delivery notice:', err.statusCode || err.message);
    });
  });

  res.json({ success: true, data: newNotif, activePushSubscribers: allSubs.length });
});

// Poll unread notifications since given timestamp
app.get('/api/notifications/poll', (req, res) => {
  const since = parseInt(req.query.since) || 0;
  const newNotifs = memNotifications.filter(n => n.timestamp > since);
  res.json({
    success: true,
    serverTime: Date.now(),
    notifications: newNotifs
  });
});

// Catch-all route to serve application UI
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Personal Expense Tracker Express API Server running on port ${PORT}`);
});
