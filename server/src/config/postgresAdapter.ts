// ============================================================================
// HIGH-PERFORMANCE POSTGRESQL ADAPTER & QUERY TRANSLATION BRIDGE
// Native PostgreSQL 18.7 (Zoophost) with T-SQL Dialect Translation
// ============================================================================

import { Pool, PoolClient } from 'pg';

const TABLE_MAP: Record<string, string> = {
  'ExpenseCategories': 'expense_categories',
  'PaymentMethods': 'payment_methods',
  'BankAccounts': 'bank_accounts',
  'Expenses': 'expenses',
  'LoanCategories': 'loan_categories',
  'Loans': 'loans',
  'LoanRepayments': 'loan_repayments',
  'BankTransactions': 'bank_transactions',
  'UserDocuments': 'user_documents',
  'EmailNotificationConfigs': 'email_notification_configs',
  'EmailNotificationLogs': 'email_notification_logs',
  'UserSettings': 'user_settings',
  'Users': 'users'
};

const COLUMN_MAP: Record<string, string> = {
  'UserId': 'user_id',
  'CategoryId': 'category_id',
  'PaymentMethodId': 'payment_method_id',
  'BankAccountId': 'bank_account_id',
  'LoanId': 'loan_id',
  'PaymentDate': 'payment_date',
  'ReferenceId': 'reference_id',
  'ExpenseDate': 'expense_date',
  'CreatedAt': 'created_at',
  'UpdatedAt': 'updated_at',
  'IsActive': 'is_active',
  'BankName': 'bank_name',
  'AccountType': 'account_type',
  'CurrentBalance': 'current_balance',
  'IsPrimarySalary': 'is_primary_salary',
  'AccountNumberMasked': 'account_number_masked',
  'LastUpdated': 'last_updated',
  'LoanName': 'loan_name',
  'LoanType': 'loan_type',
  'OriginalPrincipal': 'original_principal',
  'InterestRateAnnual': 'interest_rate_annual',
  'TenureMonths': 'tenure_months',
  'CurrentOutstanding': 'current_outstanding',
  'MonthlyEMI': 'monthly_emi',
  'StartDate': 'start_date',
  'MaturityDate': 'maturity_date',
  'DueDate': 'due_date',
  'EmiDayOfMonth': 'emi_day_of_month',
  'IsEmiActive': 'is_emi_active',
  'BorrowerName': 'borrower_name',
  'BorrowerContact': 'borrower_contact',
  'TotalPaid': 'total_paid',
  'PrincipalComponent': 'principal_component',
  'InterestComponent': 'interest_component',
  'RepaymentType': 'repayment_type',
  'IsAcknowledged': 'is_acknowledged',
  'AcknowledgedAt': 'acknowledged_at',
  'ReceiptNumber': 'receipt_number',
  'DepositedBankAccountId': 'deposited_bank_account_id',
  'SourceOrRecipient': 'source_or_recipient',
  'TransactionDate': 'transaction_date',
  'TransactionType': 'transaction_type',
  'BalanceAfter': 'balance_after',
  'OriginalFileName': 'original_file_name',
  'FileType': 'file_type',
  'FileSize': 'file_size',
  'FileData': 'file_data',
  'BlobUrl': 'blob_url',
  'FolderName': 'folder_name',
  'MonthlyIncome': 'monthly_income',
  'SalaryDay': 'salary_day',
  'DailyBudgetMode': 'daily_budget_mode',
  'CustomDailyTarget': 'custom_daily_target',
  'TargetSavings': 'target_savings',
  'DisplayName': 'display_name',
  'PasswordHash': 'password_hash',
  'RecipientEmail': 'recipient_email',
  'DailyDigestEnabled': 'daily_digest_enabled',
  'DailyDigestTime': 'daily_digest_time',
  'BudgetBreachAlert': 'budget_breach_alert',
  'EmiReminders': 'emi_reminders',
  'EmiDaysBefore': 'emi_days_before',
  'LentDueReminders': 'lent_due_reminders',
  'PaymentAcknowledgements': 'payment_acknowledgements',
  'SmtpHost': 'smtp_host',
  'SmtpPort': 'smtp_port',
  'SmtpUser': 'smtp_user',
  'SmtpPassword': 'smtp_password',
  'SenderName': 'sender_name',
  'TriggerType': 'trigger_type',
  'SentAt': 'sent_at',
  'PreviewHtml': 'preview_html',
  'ErrorMessage': 'error_message',
  'Status': 'status',
  'Recipient': 'recipient',
  'Subject': 'subject',
  'IsDebtRepayment': 'is_debt_repayment'
};

export function translateQuery(query: string, params: Record<string, any> = {}): { sql: string; values: any[] } {
  let sql = query;

  // 1. Extract & replace parameters (@Param -> $1, $2) BEFORE column/table mapping
  const values: any[] = [];
  sql = sql.replace(/@([a-zA-Z0-9_]+)/g, (_match, pName) => {
    const pKey = pName.toLowerCase().replace(/_/g, '');
    let matchedVal: any = undefined;
    for (const [k, v] of Object.entries(params)) {
      if (k.toLowerCase().replace(/_/g, '') === pKey) {
        matchedVal = v;
        break;
      }
    }
    const idx = values.length + 1;
    values.push(matchedVal);
    return `$${idx}`;
  });

  // 2. Protect and quote aliases AS camelCase -> AS "camelCase"
  const aliasPlaceholders: string[] = [];
  sql = sql.replace(/\bAS\s+([a-zA-Z][a-zA-Z0-9_]*)/gi, (match, alias) => {
    const upper = alias.toUpperCase();
    if (['INT', 'FLOAT', 'VARCHAR', 'DATE', 'TEXT'].includes(upper)) return match;
    const ph = `__ALIAS_PH_${aliasPlaceholders.length}__`;
    aliasPlaceholders.push(`AS "${alias}"`);
    return ph;
  });

  // 3. Translate SELECT TOP n
  let hasTopLimit: number | null = null;
  sql = sql.replace(/\bSELECT\s+TOP\s+(\d+)\b/gi, (_match, topNum) => {
    hasTopLimit = parseInt(topNum, 10);
    return 'SELECT';
  });

  // 4. Translate T-SQL Functions
  sql = sql.replace(/SYSUTCDATETIME\(\)/gi, 'NOW()');
  sql = sql.replace(/GETDATE\(\)/gi, 'NOW()');
  sql = sql.replace(/\bISNULL\s*\(/gi, 'COALESCE(');
  sql = sql.replace(/CONVERT\s*\(\s*VARCHAR\s*\(\s*\d+\s*\)\s*,\s*([^,]+)\s*,\s*120\s*\)/gi, "to_char($1, 'YYYY-MM-DD')");

  // 5. Translate OUTPUT INSERTED.col1, INSERTED.col2 ... INTO or VALUES ...
  const outputMatch = sql.match(/OUTPUT\s+([\s\S]+?)\s+VALUES/i);
  if (outputMatch) {
    const rawOutputCols = outputMatch[1];
    let returningCols = rawOutputCols.replace(/INSERTED\./gi, '');
    for (const [pascal, snake] of Object.entries(COLUMN_MAP)) {
      returningCols = returningCols.replace(new RegExp(`\\b${pascal}\\b`, 'g'), snake);
    }
    sql = sql.replace(/OUTPUT\s+[\s\S]+?\s+VALUES/i, 'VALUES');
    sql += ` RETURNING ${returningCols}`;
  }

  // 6. Map Table Names
  for (const [pascal, snake] of Object.entries(TABLE_MAP)) {
    const r = new RegExp(`\\b${pascal}\\b`, 'g');
    sql = sql.replace(r, snake);
  }

  // 7. Map Column Names
  for (const [pascal, snake] of Object.entries(COLUMN_MAP)) {
    const r = new RegExp(`\\b${pascal}\\b`, 'g');
    sql = sql.replace(r, snake);
  }

  // 8. Restore Protected Aliases
  aliasPlaceholders.forEach((phVal, idx) => {
    sql = sql.replace(`__ALIAS_PH_${idx}__`, phVal);
  });

  // 9. Append LIMIT if SELECT TOP was used and no existing LIMIT
  if (hasTopLimit !== null && !/\bLIMIT\b/i.test(sql) && !/\bFETCH\s+NEXT\b/i.test(sql)) {
    sql += ` LIMIT ${hasTopLimit}`;
  }

  return { sql, values };
}

export function makeCaseInsensitiveRow(row: any): any {
  if (!row || typeof row !== 'object') return row;
  const lowerMap: Record<string, any> = {};
  for (const k of Object.keys(row)) {
    lowerMap[k.toLowerCase()] = row[k];
    lowerMap[k.toLowerCase().replace(/_/g, '')] = row[k];
  }
  return new Proxy(row, {
    get(target, prop) {
      if (typeof prop === 'string') {
        const lower = prop.toLowerCase();
        if (lower in lowerMap) return lowerMap[lower];
        const noUnderscore = lower.replace(/_/g, '');
        if (noUnderscore in lowerMap) return lowerMap[noUnderscore];
      }
      return target[prop];
    }
  });
}

export class PostgresRequest {
  private params: Record<string, any> = {};
  private poolOrClient: Pool | PoolClient;

  constructor(poolOrClient: Pool | PoolClient) {
    this.poolOrClient = poolOrClient;
  }

  input(name: string, typeOrVal: any, val?: any): this {
    const finalVal = val !== undefined ? val : typeOrVal;
    this.params[name] = finalVal;
    return this;
  }

  async query(queryString: string): Promise<{ recordset: any[]; rowsAffected: number[] }> {
    const { sql, values } = translateQuery(queryString, this.params);
    try {
      const res = await this.poolOrClient.query(sql, values);
      const wrappedRows = (res.rows || []).map(r => makeCaseInsensitiveRow(r));
      return {
        recordset: wrappedRows,
        rowsAffected: [res.rowCount ?? wrappedRows.length]
      };
    } catch (err: any) {
      const isTransientConnErr =
        err.message &&
        (err.message.includes('Connection terminated') ||
          err.message.includes('closed') ||
          err.message.includes('ECONNRESET') ||
          err.message.includes('ETIMEDOUT') ||
          err.code === '57P01');

      // Retry up to 2 times if this is a transient pool connection failure
      if (isTransientConnErr && typeof (this.poolOrClient as any).connect === 'function') {
        for (let attempt = 1; attempt <= 2; attempt++) {
          console.warn(`Transient Postgres connection error (attempt ${attempt}/2), retrying in ${attempt * 300}ms...`, err.message);
          await new Promise(r => setTimeout(r, attempt * 300));
          try {
            const retryRes = await this.poolOrClient.query(sql, values);
            const wrappedRows = (retryRes.rows || []).map(r => makeCaseInsensitiveRow(r));
            return {
              recordset: wrappedRows,
              rowsAffected: [retryRes.rowCount ?? wrappedRows.length]
            };
          } catch (retryErr: any) {
            if (attempt === 2) {
              console.error('Postgres retry query exhausted:', retryErr.message);
              throw retryErr;
            }
          }
        }
      }

      console.error('Postgres query error:', err.message);
      console.error('Executed SQL:', sql);
      console.error('Values:', values);
      throw err;
    }
  }
}

export class PostgresTransaction {
  private client: PoolClient | null = null;
  private pool: Pool;

  constructor(poolWrapper: any) {
    this.pool = poolWrapper.rawPool;
  }

  async begin(): Promise<void> {
    this.client = await this.pool.connect();
    await this.client.query('BEGIN');
  }

  async commit(): Promise<void> {
    if (this.client) {
      try {
        await this.client.query('COMMIT');
      } finally {
        this.client.release();
        this.client = null;
      }
    }
  }

  async rollback(): Promise<void> {
    if (this.client) {
      try {
        await this.client.query('ROLLBACK');
      } catch (err: any) {
        console.warn('Postgres rollback notice:', err.message);
      } finally {
        this.client.release();
        this.client = null;
      }
    }
  }

  request(): PostgresRequest {
    if (!this.client) throw new Error('Transaction has not begun or is already closed');
    return new PostgresRequest(this.client);
  }
}

export class PostgresPoolWrapper {
  public rawPool: Pool;
  public serverVersion: string = '';
  public Transaction = PostgresTransaction;

  constructor(pool: Pool, serverVersion: string = '') {
    this.rawPool = pool;
    this.serverVersion = serverVersion;
  }

  request(): PostgresRequest {
    return new PostgresRequest(this.rawPool);
  }

  async query(queryString: string): Promise<{ recordset: any[]; rowsAffected: number[] }> {
    return this.request().query(queryString);
  }

  on(event: string, callback: (...args: any[]) => void): void {
    this.rawPool.on(event as any, callback);
  }

  async close(): Promise<void> {
    await this.rawPool.end();
  }
}

export async function createPostgresPool(connectionString: string): Promise<PostgresPoolWrapper> {
  const cleanUrl = connectionString.trim();
  const requiresSsl =
    /sslmode=(require|verify-full|verify-ca|prefer)/i.test(cleanUrl) ||
    /neon\.tech|supabase\./i.test(cleanUrl);

  const pool = new Pool({
    connectionString: cleanUrl,
    ssl: requiresSsl ? { rejectUnauthorized: false } : false,
    max: 8,
    min: 1,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 15000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 5000,
    statement_timeout: 30000,
    query_timeout: 30000
  });

  // Background error handler to prevent uncaught exceptions on idle sockets
  pool.on('error', (err: any) => {
    console.warn('Postgres background idle client notice:', err?.message || err);
  });

  // Verify connection
  let serverVersion = 'PostgreSQL';
  const client = await pool.connect();
  try {
    const res = await client.query('SELECT version();');
    serverVersion = (res.rows[0]?.version || 'PostgreSQL').split(' on ')[0];
    console.log(`✅ Connected successfully to PostgreSQL: ${serverVersion}`);
  } finally {
    client.release();
  }

  return new PostgresPoolWrapper(pool, serverVersion);
}
