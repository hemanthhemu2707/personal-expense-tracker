import {
  DashboardPayload,
  Expense,
  Loan,
  CreateExpenseDTO,
  LogLoanRepaymentDTO,
  AdjustLoanBalanceDTO,
  UpdateBudgetConfigDTO,
  UpdateEmiCommitmentDTO,
  AcknowledgeReceivedPaymentDTO,
  AmortizationCalculationResult,
  LoanRepayment,
  ExpenseCategory,
  LoanCategory,
  PaymentMethod,
  User,
  EmailNotificationConfig,
  EmailLogEntry,
  EmailTriggerType,
  SendTestEmailDTO,
  BankTransaction,
  BankAccount,
  CreditBankDTO,
  TransferBankDTO,
  ReconcileBankDTO,
  UserDocument,
  CreateDocumentDTO,
  UpdateDocumentDTO,
  DocumentFolderSummary,
  CashflowTraceReport,
  ErpStageSnapshot,
  PlannedEvent,
  CreatePlannedEventDTO
} from '@expense-tracker/shared';
import { queueOfflineExpense, flushOfflineQueue, OfflinePendingExpense } from './offlineSync';

const BASE_URL = '/api';

async function request<T>(endpoint: string, options: RequestInit = {}, retryCount = 0): Promise<T> {
  const token = localStorage.getItem('token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    'Pragma': 'no-cache',
    'Expires': '0',
    ...(options.headers as Record<string, string> || {})
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const separator = endpoint.includes('?') ? '&' : '?';
  const url = `${BASE_URL}${endpoint}${separator}_t=${Date.now()}`;

  try {
    const response = await fetch(url, {
      cache: 'no-store',
      ...options,
      headers
    });

    if (!response.ok) {
      if (response.status === 401) {
        if (!endpoint.includes('/auth/login') && !endpoint.includes('/auth/register')) {
          localStorage.removeItem('token');
          window.dispatchEvent(new CustomEvent('auth:unauthorized'));
          throw new Error('Your session has expired. Please sign in again.');
        }
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.error || 'Invalid email or password. Please check your credentials.');
      }
      if (response.status === 413) {
        throw new Error('File payload exceeds cloud server limit (HTTP 413). Please choose a smaller file or compressed PDF (max ~3.5 MB).');
      }

      // Automatically retry on transient cold start timeouts (502, 503, 504)
      const isTransientHttp = response.status === 502 || response.status === 503 || response.status === 504;
      if (isTransientHttp && retryCount < 2) {
        const backoff = (retryCount + 1) * 800;
        console.warn(`Transient HTTP ${response.status} from gateway, auto-retrying in ${backoff}ms (attempt ${retryCount + 1}/2)...`);
        await new Promise(r => setTimeout(r, backoff));
        return request<T>(endpoint, options, retryCount + 1);
      }

      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText || 'Request failed'}`);
    }

    return response.json();
  } catch (err: any) {
    const isNetworkErr = err instanceof TypeError && (err.message.includes('fetch') || err.message.includes('network') || err.message.includes('Failed'));
    if (isNetworkErr && retryCount < 2 && navigator.onLine) {
      const backoff = (retryCount + 1) * 800;
      console.warn(`Transient network glitch, auto-retrying in ${backoff}ms (attempt ${retryCount + 1}/2)...`, err.message);
      await new Promise(r => setTimeout(r, backoff));
      return request<T>(endpoint, options, retryCount + 1);
    }
    throw err;
  }
}

export const api = {
  // Auth
  login: (email?: string, password?: string) =>
    request<{ success: boolean; token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    }),

  register: (email: string, password?: string, monthlyIncome?: number, name?: string) =>
    request<{ success: boolean; token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, monthlyIncome, name })
    }),

  getProfile: () => request<User>('/auth/profile'),

  updateMonthlyIncome: (monthlyIncome: number) =>
    request<{ success: boolean; monthlyIncome: number }>('/auth/income', {
      method: 'PUT',
      body: JSON.stringify({ monthlyIncome })
    }),

  updateBudgetConfig: (dto: UpdateBudgetConfigDTO) =>
    request<{ success: boolean; config: any }>('/auth/budget-config', {
      method: 'PUT',
      body: JSON.stringify(dto)
    }),

  // Health
  getHealth: () => request<{ status: string; database: any }>('/health'),

  // Dashboard Aggregates
  getDashboard: () => request<DashboardPayload & { dbStatus: any }>('/dashboard'),

  // Date-Range Cashflow Trace & ERP Forecast
  getAnalyticsTrace: (from?: string, to?: string, category?: string) => {
    const query = new URLSearchParams();
    if (from) query.append('from', from);
    if (to) query.append('to', to);
    if (category) query.append('category', category);
    const qs = query.toString();
    return request<{ trace: CashflowTraceReport; forecast: ErpStageSnapshot }>(
      `/analytics/trace${qs ? `?${qs}` : ''}`
    );
  },

  // Expenses
  getExpenses: (filters: Record<string, any> = {}) => {
    const query = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') query.append(k, String(v));
    });
    return request<Expense[]>(`/expenses?${query.toString()}`);
  },

  createExpense: async (dto: CreateExpenseDTO): Promise<{ data: Expense; offline?: boolean }> => {
    if (!navigator.onLine) {
      const queued = queueOfflineExpense(dto);
      return {
        data: {
          id: Date.now(),
          userId: 1,
          amount: dto.amount,
          categoryId: dto.categoryId,
          paymentMethodId: dto.paymentMethodId,
          expenseDate: dto.expenseDate,
          description: dto.description || '',
          createdAt: new Date().toISOString(),
          isActive: true
        },
        offline: true
      };
    }

    try {
      const data = await request<Expense>('/expenses', {
        method: 'POST',
        body: JSON.stringify(dto)
      });
      return { data, offline: false };
    } catch (err: any) {
      // ONLY queue offline if network failed completely (e.g. offline or failed to connect)
      // If the server answered with an error (401, 400, 500), we MUST throw it to alert the user/session!
      const isNetworkError = !navigator.onLine || (err instanceof TypeError && err.message?.toLowerCase().includes('fetch'));
      if (isNetworkError) {
        console.warn('Network unreachable while posting expense, queueing offline:', err);
        const queued = queueOfflineExpense(dto);
        return {
          data: {
            id: Date.now(),
            userId: 1,
            amount: dto.amount,
            categoryId: dto.categoryId,
            paymentMethodId: dto.paymentMethodId,
            expenseDate: dto.expenseDate,
            description: dto.description || '',
            createdAt: new Date().toISOString(),
            isActive: true
          },
          offline: true
        };
      }
      throw err;
    }
  },

  updateExpense: (id: number, dto: Partial<CreateExpenseDTO>) =>
    request<{ success: boolean; id: number }>(`/expenses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(dto)
    }),

  deleteExpense: (id: number) =>
    request<{ success: boolean }>(`/expenses/${id}`, {
      method: 'DELETE'
    }),

  syncOfflineBatch: (expenses: OfflinePendingExpense[]) =>
    request<{ success: boolean; syncedCount: number }>('/expenses/sync-offline', {
      method: 'POST',
      body: JSON.stringify({ expenses })
    }),

  // Categories
  getCategories: () => request<ExpenseCategory[]>('/categories'),

  createCategory: (dto: { name: string; icon: string; type?: string; isDebtRepayment?: boolean }) =>
    request<ExpenseCategory>('/categories', {
      method: 'POST',
      body: JSON.stringify(dto)
    }),

  updateCategory: (id: number, dto: { name?: string; icon?: string; type?: string; isDebtRepayment?: boolean }) =>
    request<{ success: boolean; id: number }>(`/categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(dto)
    }),

  deleteCategory: (id: number) =>
    request<{ success: boolean }>(`/categories/${id}`, {
      method: 'DELETE'
    }),

  // Loan Categories
  getLoanCategories: () => request<LoanCategory[]>('/loan-categories'),

  createLoanCategory: (dto: { name: string; icon: string; direction?: string }) =>
    request<LoanCategory>('/loan-categories', {
      method: 'POST',
      body: JSON.stringify(dto)
    }),

  updateLoanCategory: (id: number, dto: { name?: string; icon?: string; direction?: string }) =>
    request<{ success: boolean; id: number }>(`/loan-categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(dto)
    }),

  deleteLoanCategory: (id: number) =>
    request<{ success: boolean }>(`/loan-categories/${id}`, {
      method: 'DELETE'
    }),

  getPaymentMethods: () => request<PaymentMethod[]>('/payment-methods'),

  // Loans & Debts
  getLoans: () => request<Loan[]>('/loans'),

  getAllLoanRepayments: () => request<LoanRepayment[]>('/loans/repayments'),

  getLoanById: (id: number) =>
    request<{
      loan: Loan;
      repayments: LoanRepayment[];
      amortization: AmortizationCalculationResult;
    }>(`/loans/${id}`),

  logRepayment: (id: number, dto: { paymentDate: string; totalPaid: number; repaymentType: string; bankAccountId?: number }) =>
    request<any>(`/loans/${id}/repay`, {
      method: 'POST',
      body: JSON.stringify(dto)
    }),

  adjustLoan: (id: number, dto: AdjustLoanBalanceDTO) =>
    request<any>(`/loans/${id}/adjust`, {
      method: 'PUT',
      body: JSON.stringify(dto)
    }),

  createLoan: (dto: Partial<Loan> & { bankAccountId?: number; deductFromAccount?: boolean }) =>
    request<Loan>('/loans', {
      method: 'POST',
      body: JSON.stringify(dto)
    }),

  updateEmiCommitment: (id: number, dto: UpdateEmiCommitmentDTO) =>
    request<any>(`/loans/${id}/emi-commitment`, {
      method: 'PUT',
      body: JSON.stringify(dto)
    }),

  acknowledgeReceivedPayment: (id: number, dto: { amount: number; paymentDate?: string; notes?: string; bankAccountId?: number }) =>
    request<any>(`/loans/${id}/acknowledge-payment`, {
      method: 'POST',
      body: JSON.stringify(dto)
    }),

  updateLoan: (id: number, dto: Partial<Loan>) =>
    request<{ success: boolean; message: string }>(`/loans/${id}`, {
      method: 'PUT',
      body: JSON.stringify(dto)
    }),

  deleteLoan: (id: number) =>
    request<{ success: boolean; message: string }>(`/loans/${id}`, {
      method: 'DELETE'
    }),

  deleteRepayment: (repaymentId: number) =>
    request<{ success: boolean; message: string; loanId?: number; restoredOutstanding?: number; restoredBankBalance?: number }>(`/loans/repayments/${repaymentId}`, {
      method: 'DELETE'
    }),

  updateRepayment: (repaymentId: number, dto: { totalPaid: number; paymentDate: string; repaymentType: string; bankAccountId?: number }) =>
    request<{ success: boolean; message: string; newOutstanding?: number }>(`/loans/repayments/${repaymentId}`, {
      method: 'PUT',
      body: JSON.stringify(dto)
    }),

  // Bank Accounts, Transfers, Credits & Reconciliation
  getBankAccounts: () => request<BankAccount[]>('/bank-accounts'),

  createBankAccount: (dto: {
    bankName: string;
    accountType?: string;
    currentBalance: number;
    isPrimarySalary?: boolean;
    accountNumberMasked?: string;
  }) =>
    request<BankAccount>('/bank-accounts', {
      method: 'POST',
      body: JSON.stringify(dto)
    }),

  deleteBankAccount: (id: number) =>
    request<{ success: boolean; message: string }>(`/bank-accounts/${id}`, {
      method: 'DELETE'
    }),

  creditBankAccount: (dto: CreditBankDTO) =>
    request<{ success: boolean; message: string; bankName: string; amountCredited: number; newBalance: number; transaction: BankTransaction }>('/bank-accounts/credit', {
      method: 'POST',
      body: JSON.stringify(dto)
    }),

  transferBetweenAccounts: (dto: TransferBankDTO) =>
    request<{ success: boolean; message: string; fromAccount: any; toAccount: any; amount: number }>('/bank-accounts/transfer', {
      method: 'POST',
      body: JSON.stringify(dto)
    }),

  reconcileBankAccount: (id: number, dto: { targetBalance: number; reason?: string; reconcileDate?: string }) =>
    request<{ success: boolean; message: string; bankAccountId: number; previousBalance: number; newBalance: number; variation: number }>(`/bank-accounts/${id}/reconcile`, {
      method: 'POST',
      body: JSON.stringify(dto)
    }),

  adjustBankAccount: (id: number, dto: { currentBalance: number; notes?: string }) =>
    request<{ success: boolean; message: string; bankAccountId: number; currentBalance: number }>(`/bank-accounts/${id}`, {
      method: 'PUT',
      body: JSON.stringify(dto)
    }),

  getBankTransactions: () => request<BankTransaction[]>('/bank-accounts/transactions'),

  deleteBankTransaction: (id: number) =>
    request<{ success: boolean; message: string; restoredBalance?: number }>(`/bank-accounts/transactions/${id}`, {
      method: 'DELETE'
    }),

  // Notifications & Email Automation
  getNotificationConfig: () => request<EmailNotificationConfig>('/notifications/config'),

  updateNotificationConfig: (dto: Partial<EmailNotificationConfig>) =>
    request<{ message: string; config: EmailNotificationConfig }>('/notifications/config', {
      method: 'PUT',
      body: JSON.stringify(dto)
    }),

  sendTestNotification: (dto: SendTestEmailDTO) =>
    request<{ message: string; log: EmailLogEntry }>('/notifications/test', {
      method: 'POST',
      body: JSON.stringify(dto)
    }),

  getNotificationLogs: () => request<EmailLogEntry[]>('/notifications/logs'),

  getTemplatePreview: (type: EmailTriggerType) =>
    request<{ subject: string; html: string }>(`/notifications/preview/${type}`),

  triggerDailyDigest: () =>
    request<{ message: string; log: EmailLogEntry }>('/notifications/trigger-digest', {
      method: 'POST'
    }),

  // My Documents & File Vault
  getDocuments: (params?: { search?: string; folder?: string; category?: string; fileType?: string; includeData?: boolean }) => {
    const query = new URLSearchParams();
    if (params?.search) query.append('search', params.search);
    if (params?.folder) query.append('folder', params.folder);
    if (params?.category) query.append('category', params.category);
    if (params?.fileType) query.append('fileType', params.fileType);
    if (params?.includeData) query.append('includeData', 'true');
    const qs = query.toString();
    return request<UserDocument[]>(`/documents${qs ? '?' + qs : ''}`);
  },

  getDocumentById: (id: number) => request<UserDocument>(`/documents/${id}`),

  createDocument: (dto: CreateDocumentDTO) =>
    request<UserDocument>('/documents', {
      method: 'POST',
      body: JSON.stringify(dto)
    }),

  updateDocument: (id: number, dto: UpdateDocumentDTO) =>
    request<UserDocument>(`/documents/${id}`, {
      method: 'PUT',
      body: JSON.stringify(dto)
    }),

  deleteDocument: (id: number) =>
    request<{ success: boolean; message: string }>(`/documents/${id}`, {
      method: 'DELETE'
    }),

  getDocumentFolders: () => request<DocumentFolderSummary[]>('/documents/folders'),

  // Planned Events (Custom ERP Spikes)
  getPlannedEvents: () => request<PlannedEvent[]>('/planned-events'),

  createPlannedEvent: (dto: CreatePlannedEventDTO) =>
    request<PlannedEvent>('/planned-events', {
      method: 'POST',
      body: JSON.stringify(dto)
    }),

  togglePlannedEvent: (id: number, isCompleted: boolean) =>
    request<PlannedEvent>(`/planned-events/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isCompleted })
    }),

  deletePlannedEvent: (id: number) =>
    request<{ success: boolean }>(`/planned-events/${id}`, {
      method: 'DELETE'
    }),

  // Offline queue trigger
  flushOffline: () => flushOfflineQueue(items => api.syncOfflineBatch(items))
};
