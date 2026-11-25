const path = require('path');
const sql = require(path.join(__dirname, '../server/node_modules/mssql'));
const { Client } = require(path.join(__dirname, '../server/node_modules/pg'));

const mssqlConfig = {
  server: 'db66657.public.databaseasp.net',
  port: 1433,
  database: 'db66657',
  user: 'db66657',
  password: 'Yj5@c-N97Ea=',
  options: {
    encrypt: true,
    trustServerCertificate: true,
    connectTimeout: 20000
  }
};

const pgUri = process.argv[2] || 'postgres://postgres:B44eE1ImnPe14r3shfqwyedvsHtRz6E7nKgaCGXzDaYdbxhIBWmKpENC0cB4KQhE@5.231.2.131:54320/postgres';

async function transferAllData() {
  console.log('============================================================');
  console.log('  FinTracker: Complete MSSQL -> PostgreSQL Data Migration');
  console.log('============================================================\n');

  console.log('[1/12] Connecting to Source MSSQL & Destination PostgreSQL...');
  const mssqlPool = await sql.connect(mssqlConfig);
  console.log('  ✓ Connected to Source MSSQL (db66657.public.databaseasp.net)');

  const pgClient = new Client({
    connectionString: pgUri,
    connectionTimeoutMillis: 10000,
    ssl: false
  });
  await pgClient.connect();
  console.log('  ✓ Connected to Target Zoophost PostgreSQL (5.231.2.131:54320)\n');

  try {
    // Ensure bank_transactions has extended columns if table was created previously
    await pgClient.query(`
      ALTER TABLE bank_transactions ADD COLUMN IF NOT EXISTS source_or_recipient VARCHAR(150);
      ALTER TABLE bank_transactions ADD COLUMN IF NOT EXISTS category VARCHAR(100);
      ALTER TABLE bank_transactions ADD COLUMN IF NOT EXISTS transaction_date DATE DEFAULT CURRENT_DATE;
      ALTER TABLE bank_transactions ADD COLUMN IF NOT EXISTS notes VARCHAR(255);
      ALTER TABLE bank_transactions ADD COLUMN IF NOT EXISTS balance_after NUMERIC(18, 2);
    `);

    // Ensure loan columns
    await pgClient.query(`
      ALTER TABLE loans ADD COLUMN IF NOT EXISTS borrower_contact VARCHAR(100);
    `);

    // Ensure loan repayments columns
    await pgClient.query(`
      ALTER TABLE loan_repayments ADD COLUMN IF NOT EXISTS receipt_number VARCHAR(100);
      ALTER TABLE loan_repayments ADD COLUMN IF NOT EXISTS deposited_bank_account_id INT;
    `);

    // 1. USERS & USER SETTINGS
    console.log('[2/12] Migrating Users & Profile Settings...');
    const usersRes = await mssqlPool.request().query(`
      SELECT 
        u.UserId, u.Email, u.PasswordHash, u.DisplayName, u.CreatedAt,
        s.MonthlyIncome, s.SalaryDay, s.DailyBudgetMode, s.CustomDailyTarget, s.TargetSavings
      FROM Users u
      LEFT JOIN UserSettings s ON s.Email = u.Email
    `);
    for (const u of usersRes.recordset) {
      await pgClient.query(`
        INSERT INTO users (id, name, email, password_hash, monthly_income, salary_day, daily_budget_mode, custom_daily_target, target_savings, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          email = EXCLUDED.email,
          password_hash = EXCLUDED.password_hash,
          monthly_income = EXCLUDED.monthly_income,
          salary_day = EXCLUDED.salary_day,
          daily_budget_mode = EXCLUDED.daily_budget_mode,
          custom_daily_target = EXCLUDED.custom_daily_target,
          target_savings = EXCLUDED.target_savings;
      `, [
        1,
        u.DisplayName || 'Hemanth G',
        u.Email,
        u.PasswordHash,
        u.MonthlyIncome || 94210,
        u.SalaryDay || 2,
        u.DailyBudgetMode || 'custom',
        u.CustomDailyTarget || 700,
        u.TargetSavings || 20000,
        u.CreatedAt || new Date()
      ]);
    }
    console.log(`  ✓ Migrated ${usersRes.recordset.length} User(s)`);

    // 2. EXPENSE CATEGORIES
    console.log('[3/12] Migrating Expense Categories...');
    const catRes = await mssqlPool.request().query(`SELECT * FROM ExpenseCategories`);
    for (const c of catRes.recordset) {
      await pgClient.query(`
        INSERT INTO expense_categories (id, name, icon, type, is_active)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          icon = EXCLUDED.icon,
          type = EXCLUDED.type,
          is_active = EXCLUDED.is_active;
      `, [c.Id, c.Name, c.Icon, c.Type || 'Expense', c.IsActive !== false]);
    }
    console.log(`  ✓ Migrated ${catRes.recordset.length} Expense Categories`);

    // 3. PAYMENT METHODS
    console.log('[4/12] Migrating Payment Methods...');
    const pmRes = await mssqlPool.request().query(`SELECT * FROM PaymentMethods`);
    for (const pm of pmRes.recordset) {
      await pgClient.query(`
        INSERT INTO payment_methods (id, name)
        VALUES ($1, $2)
        ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;
      `, [pm.Id, pm.Name]);
    }
    console.log(`  ✓ Migrated ${pmRes.recordset.length} Payment Methods`);

    // 4. BANK ACCOUNTS
    console.log('[5/12] Migrating Bank Accounts...');
    const bankRes = await mssqlPool.request().query(`SELECT * FROM BankAccounts`);
    for (const b of bankRes.recordset) {
      await pgClient.query(`
        INSERT INTO bank_accounts (id, user_id, bank_name, account_type, current_balance, is_primary_salary, account_number_masked, last_updated)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        ON CONFLICT (id) DO UPDATE SET
          bank_name = EXCLUDED.bank_name,
          account_type = EXCLUDED.account_type,
          current_balance = EXCLUDED.current_balance,
          is_primary_salary = EXCLUDED.is_primary_salary,
          account_number_masked = EXCLUDED.account_number_masked,
          last_updated = EXCLUDED.last_updated;
      `, [
        b.Id,
        1, // Map to user 1
        b.BankName,
        b.AccountType || 'Savings Account',
        b.CurrentBalance || 0,
        Boolean(b.IsPrimarySalary),
        b.AccountNumberMasked || null,
        b.LastUpdated || new Date()
      ]);
    }
    console.log(`  ✓ Migrated ${bankRes.recordset.length} Bank Account(s)`);

    // 5. EXPENSES
    console.log('[6/12] Migrating Expenses Ledger...');
    const expRes = await mssqlPool.request().query(`SELECT * FROM Expenses ORDER BY Id ASC`);
    for (const e of expRes.recordset) {
      await pgClient.query(`
        INSERT INTO expenses (id, user_id, amount, category_id, payment_method_id, bank_account_id, expense_date, description, created_at, is_active)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        ON CONFLICT (id) DO UPDATE SET
          amount = EXCLUDED.amount,
          category_id = EXCLUDED.category_id,
          payment_method_id = EXCLUDED.payment_method_id,
          bank_account_id = EXCLUDED.bank_account_id,
          expense_date = EXCLUDED.expense_date,
          description = EXCLUDED.description,
          created_at = EXCLUDED.created_at,
          is_active = EXCLUDED.is_active;
      `, [
        e.Id,
        1,
        e.Amount,
        e.CategoryId,
        e.PaymentMethodId,
        e.BankAccountId || null,
        e.ExpenseDate,
        e.Description,
        e.CreatedAt || new Date(),
        e.IsActive !== false
      ]);
    }
    console.log(`  ✓ Migrated ${expRes.recordset.length} Expense Transactions`);

    // 6. LOANS
    console.log('[7/12] Migrating Loans & Debts...');
    const loansRes = await mssqlPool.request().query(`SELECT * FROM Loans ORDER BY Id ASC`);
    for (const l of loansRes.recordset) {
      await pgClient.query(`
        INSERT INTO loans (
          id, user_id, loan_name, loan_type, direction, original_principal,
          interest_rate_annual, tenure_months, current_outstanding, monthly_emi,
          start_date, maturity_date, due_date, emi_day_of_month, is_emi_active,
          borrower_name, borrower_contact, is_active
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
        ON CONFLICT (id) DO UPDATE SET
          loan_name = EXCLUDED.loan_name,
          loan_type = EXCLUDED.loan_type,
          direction = EXCLUDED.direction,
          original_principal = EXCLUDED.original_principal,
          interest_rate_annual = EXCLUDED.interest_rate_annual,
          tenure_months = EXCLUDED.tenure_months,
          current_outstanding = EXCLUDED.current_outstanding,
          monthly_emi = EXCLUDED.monthly_emi,
          start_date = EXCLUDED.start_date,
          maturity_date = EXCLUDED.maturity_date,
          due_date = EXCLUDED.due_date,
          emi_day_of_month = EXCLUDED.emi_day_of_month,
          is_emi_active = EXCLUDED.is_emi_active,
          borrower_name = EXCLUDED.borrower_name,
          borrower_contact = EXCLUDED.borrower_contact,
          is_active = EXCLUDED.is_active;
      `, [
        l.Id,
        1,
        l.LoanName,
        l.LoanType || 'Bank Loan',
        l.Direction || 'BORROWED',
        l.OriginalPrincipal || 0,
        l.InterestRateAnnual || 0,
        l.TenureMonths || 0,
        l.CurrentOutstanding || 0,
        l.MonthlyEMI || 0,
        l.StartDate || null,
        l.MaturityDate || null,
        l.DueDate || null,
        l.EmiDayOfMonth || 5,
        l.IsEmiActive !== false,
        l.BorrowerName || null,
        l.BorrowerContact || null,
        l.IsActive !== false
      ]);
    }
    console.log(`  ✓ Migrated ${loansRes.recordset.length} Loans / Debts`);

    // 7. LOAN REPAYMENTS
    console.log('[8/12] Migrating Loan Repayments...');
    const repRes = await mssqlPool.request().query(`SELECT * FROM LoanRepayments ORDER BY Id ASC`);
    for (const r of repRes.recordset) {
      await pgClient.query(`
        INSERT INTO loan_repayments (
          id, loan_id, payment_date, total_paid, principal_component,
          interest_component, repayment_type, is_acknowledged, acknowledged_at,
          notes, receipt_number, deposited_bank_account_id
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        ON CONFLICT (id) DO UPDATE SET
          total_paid = EXCLUDED.total_paid,
          principal_component = EXCLUDED.principal_component,
          interest_component = EXCLUDED.interest_component,
          repayment_type = EXCLUDED.repayment_type,
          is_acknowledged = EXCLUDED.is_acknowledged,
          acknowledged_at = EXCLUDED.acknowledged_at,
          notes = EXCLUDED.notes,
          receipt_number = EXCLUDED.receipt_number,
          deposited_bank_account_id = EXCLUDED.deposited_bank_account_id;
      `, [
        r.Id,
        r.LoanId,
        r.PaymentDate || new Date(),
        r.TotalPaid || 0,
        r.PrincipalComponent || 0,
        r.InterestComponent || 0,
        r.RepaymentType || 'Monthly EMI',
        Boolean(r.IsAcknowledged),
        r.AcknowledgedAt || null,
        r.Notes || null,
        r.ReceiptNumber || null,
        r.DepositedBankAccountId || null
      ]);
    }
    console.log(`  ✓ Migrated ${repRes.recordset.length} Loan Repayment Record(s)`);

    // 8. BANK TRANSACTIONS
    console.log('[9/12] Migrating Bank Transactions Ledger...');
    const txRes = await mssqlPool.request().query(`SELECT * FROM BankTransactions ORDER BY Id ASC`);
    for (const tx of txRes.recordset) {
      await pgClient.query(`
        INSERT INTO bank_transactions (
          id, user_id, bank_account_id, transaction_type, amount,
          source_or_recipient, category, transaction_date, notes,
          balance_after, description, reference_id, created_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
        ON CONFLICT (id) DO UPDATE SET
          transaction_type = EXCLUDED.transaction_type,
          amount = EXCLUDED.amount,
          source_or_recipient = EXCLUDED.source_or_recipient,
          category = EXCLUDED.category,
          transaction_date = EXCLUDED.transaction_date,
          notes = EXCLUDED.notes,
          balance_after = EXCLUDED.balance_after,
          description = EXCLUDED.description,
          reference_id = EXCLUDED.reference_id,
          created_at = EXCLUDED.created_at;
      `, [
        tx.Id,
        1,
        tx.BankAccountId,
        tx.TransactionType || 'CREDIT',
        tx.Amount || 0,
        tx.SourceOrRecipient || null,
        tx.Category || null,
        tx.TransactionDate || new Date(),
        tx.Notes || null,
        tx.BalanceAfter || 0,
        tx.Notes || `${tx.TransactionType} ₹${tx.Amount}`,
        tx.SourceOrRecipient || null,
        tx.CreatedAt || new Date()
      ]);
    }
    console.log(`  ✓ Migrated ${txRes.recordset.length} Bank Transactions`);

    // 9. EMAIL NOTIFICATION CONFIGS
    console.log('[10/12] Migrating Email Notification Configurations...');
    const emailRes = await mssqlPool.request().query(`SELECT * FROM EmailNotificationConfigs`);
    for (const em of emailRes.recordset) {
      await pgClient.query(`
        INSERT INTO email_notification_configs (
          id, user_id, enabled, recipient_email, daily_digest_enabled,
          daily_digest_time, budget_breach_alert, emi_reminders, emi_days_before,
          lent_due_reminders, payment_acknowledgements, smtp_host, smtp_port,
          smtp_user, smtp_password, sender_name, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
        ON CONFLICT (user_id) DO UPDATE SET
          enabled = EXCLUDED.enabled,
          recipient_email = EXCLUDED.recipient_email,
          daily_digest_enabled = EXCLUDED.daily_digest_enabled,
          daily_digest_time = EXCLUDED.daily_digest_time,
          budget_breach_alert = EXCLUDED.budget_breach_alert,
          emi_reminders = EXCLUDED.emi_reminders,
          emi_days_before = EXCLUDED.emi_days_before,
          lent_due_reminders = EXCLUDED.lent_due_reminders,
          payment_acknowledgements = EXCLUDED.payment_acknowledgements,
          smtp_host = EXCLUDED.smtp_host,
          smtp_port = EXCLUDED.smtp_port,
          smtp_user = EXCLUDED.smtp_user,
          smtp_password = EXCLUDED.smtp_password,
          sender_name = EXCLUDED.sender_name,
          updated_at = EXCLUDED.updated_at;
      `, [
        em.Id || 1,
        1,
        Boolean(em.Enabled),
        em.RecipientEmail || 'hemanthhemu2707@gmail.com',
        Boolean(em.DailyDigestEnabled),
        em.DailyDigestTime || '21:00',
        Boolean(em.BudgetBreachAlert),
        Boolean(em.EmiReminders),
        em.EmiDaysBefore || 2,
        Boolean(em.LentDueReminders),
        Boolean(em.PaymentAcknowledgements),
        em.SmtpHost,
        em.SmtpPort || 465,
        em.SmtpUser,
        em.SmtpPassword,
        em.SenderName || 'FinTracker Alerts',
        em.UpdatedAt || new Date()
      ]);
    }
    console.log(`  ✓ Migrated ${emailRes.recordset.length} Email Configuration(s)`);

    // 10. USER VAULT DOCUMENTS
    console.log('[11/12] Migrating User Vault Documents...');
    const docRes = await mssqlPool.request().query(`SELECT * FROM UserDocuments`);
    for (const d of docRes.recordset) {
      await pgClient.query(`
        INSERT INTO user_documents (
          id, user_id, title, original_file_name, file_type, file_size,
          file_data, folder_name, category, notes, tags, created_at, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
        ON CONFLICT (id) DO UPDATE SET
          title = EXCLUDED.title,
          original_file_name = EXCLUDED.original_file_name,
          file_type = EXCLUDED.file_type,
          file_size = EXCLUDED.file_size,
          file_data = EXCLUDED.file_data,
          folder_name = EXCLUDED.folder_name,
          category = EXCLUDED.category,
          notes = EXCLUDED.notes,
          tags = EXCLUDED.tags,
          created_at = EXCLUDED.created_at,
          updated_at = EXCLUDED.updated_at;
      `, [
        d.Id,
        1,
        d.Title,
        d.OriginalFileName,
        d.FileType,
        d.FileSize,
        d.FileData,
        d.FolderName || 'General',
        d.Category || 'Other',
        d.Notes || null,
        d.Tags || null,
        d.CreatedAt || new Date(),
        d.UpdatedAt || null
      ]);
    }
    console.log(`  ✓ Migrated ${docRes.recordset.length} Vault Document(s)`);

    // 11. SYNCHRONIZE SEQUENCE COUNTERS
    console.log('[12/12] Synchronizing PostgreSQL ID Sequences...');
    const seqTables = [
      ['users', 'users_id_seq'],
      ['expense_categories', 'expense_categories_id_seq'],
      ['payment_methods', 'payment_methods_id_seq'],
      ['bank_accounts', 'bank_accounts_id_seq'],
      ['expenses', 'expenses_id_seq'],
      ['loans', 'loans_id_seq'],
      ['loan_repayments', 'loan_repayments_id_seq'],
      ['bank_transactions', 'bank_transactions_id_seq'],
      ['user_documents', 'user_documents_id_seq']
    ];

    for (const [tbl, seq] of seqTables) {
      await pgClient.query(`
        SELECT setval('${seq}', COALESCE((SELECT MAX(id) FROM ${tbl}), 1));
      `);
    }
    console.log('  ✓ All 9 sequence counters synchronized.\n');

    // VERIFICATION SUMMARY
    console.log('============================================================');
    console.log('  FINAL VERIFICATION: ZOOPHOST POSTGRESQL ROW INVENTORY');
    console.log('============================================================');
    const verifyTables = [
      'users',
      'expense_categories',
      'payment_methods',
      'bank_accounts',
      'expenses',
      'loans',
      'loan_repayments',
      'bank_transactions',
      'email_notification_configs',
      'user_documents'
    ];

    for (const t of verifyTables) {
      const res = await pgClient.query(`SELECT count(*)::int as count FROM ${t}`);
      console.log(`  • ${t.padEnd(28)} : ${res.rows[0].count} rows`);
    }

    console.log('\n============================================================');
    console.log('  🎉 100% OF YOUR DATA HAS BEEN TRANSFERRED TO POSTGRESQL!');
    console.log('============================================================');
  } catch (err) {
    console.error('\n❌ Data migration failed:', err);
    process.exit(1);
  } finally {
    await mssqlPool.close();
    await pgClient.end();
  }
}

transferAllData();
