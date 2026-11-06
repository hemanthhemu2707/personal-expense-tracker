import {
  DashboardPayload,
  Expense,
  Loan,
  CreateExpenseDTO,
  LogLoanRepaymentDTO,
  AdjustLoanBalanceDTO,
  AmortizationCalculationResult,
  LoanRepayment
} from '@expense-tracker/shared';
import { queueOfflineExpense, flushOfflineQueue, OfflinePendingExpense } from './offlineSync';

const BASE_URL = '/api';

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {})
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`);
  }

  return response.json();
}

export const api = {
  // Health
  getHealth: () => request<{ status: string; database: any }>('/health'),

  // Dashboard Aggregates
  getDashboard: () => request<DashboardPayload & { dbStatus: any }>('/dashboard'),

  // Expenses
  getExpenses: (filters: Record<string, any> = {}) => {
    const query = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') query.append(k, String(v));
    });
    return request<Expense[]>(`/expenses?${query.toString()}`);
  },

  createExpense: async (dto: CreateExpenseDTO): Promise<{ data: Expense; offline?: boolean }> => {
    // If browser is offline, queue directly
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
    } catch (err) {
      // Network failure fallback
      console.warn('Network error while posting expense, queueing offline:', err);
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

  // Loans & Debts
  getLoans: () => request<Loan[]>('/loans'),

  getLoanById: (id: number) =>
    request<{
      loan: Loan;
      repayments: LoanRepayment[];
      amortization: AmortizationCalculationResult;
    }>(`/loans/${id}`),

  logRepayment: (id: number, dto: { paymentDate: string; totalPaid: number; repaymentType: string }) =>
    request<any>(`/loans/${id}/repay`, {
      method: 'POST',
      body: JSON.stringify(dto)
    }),

  adjustLoan: (id: number, dto: AdjustLoanBalanceDTO) =>
    request<any>(`/loans/${id}/adjust`, {
      method: 'PUT',
      body: JSON.stringify(dto)
    }),

  createLoan: (dto: Partial<Loan>) =>
    request<Loan>('/loans', {
      method: 'POST',
      body: JSON.stringify(dto)
    }),

  // Settings & Income
  updateMonthlyIncome: (monthlyIncome: number) =>
    request<{ success: boolean; monthlyIncome: number }>('/auth/income', {
      method: 'PUT',
      body: JSON.stringify({ monthlyIncome })
    }),

  // Offline queue trigger
  flushOffline: () => flushOfflineQueue(items => api.syncOfflineBatch(items))
};
