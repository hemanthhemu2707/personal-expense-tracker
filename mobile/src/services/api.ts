import { storage } from './storage';
import {
  DashboardPayload,
  Expense,
  Loan,
  CreateExpenseDTO,
  ExpenseCategory,
  PaymentMethod,
  BankAccount
} from '../types';

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const baseUrl = await storage.getApiUrl();
  const token = await storage.getToken();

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

  // Anti-cache busting query param
  const separator = endpoint.includes('?') ? '&' : '?';
  const url = `${baseUrl}${endpoint}${separator}_t=${Date.now()}`;

  const response = await fetch(url, {
    ...options,
    headers
  });

  if (!response.ok) {
    let errorMsg = `Server error (${response.status})`;
    try {
      const errJson = await response.json();
      if (errJson?.error) errorMsg = errJson.error;
    } catch {}
    throw new Error(errorMsg);
  }

  return response.json() as Promise<T>;
}

export const api = {
  // Auth
  async login(email: string, password: string): Promise<{ token: string; user: any }> {
    const data = await request<{ token: string; user: any }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    if (data?.token) {
      await storage.setToken(data.token);
    }
    return data;
  },

  async register(email: string, password: string, monthlyIncome: number): Promise<{ token: string; user: any }> {
    const data = await request<{ token: string; user: any }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, monthlyIncome })
    });
    if (data?.token) {
      await storage.setToken(data.token);
    }
    return data;
  },

  // Dashboard with cache fallback
  async getDashboard(): Promise<DashboardPayload> {
    try {
      const data = await request<DashboardPayload>('/dashboard');
      if (data && data.metrics) {
        await storage.setCachedDashboard(data);
      }
      return data;
    } catch (err) {
      const cached = await storage.getCachedDashboard();
      if (cached) return cached;
      throw err;
    }
  },

  // Expenses
  async getExpenses(limit = 100): Promise<Expense[]> {
    return request<Expense[]>(`/expenses?limit=${limit}`);
  },

  async createExpense(dto: CreateExpenseDTO): Promise<Expense> {
    return request<Expense>('/expenses', {
      method: 'POST',
      body: JSON.stringify(dto)
    });
  },

  async deleteExpense(id: number): Promise<void> {
    await request<void>(`/expenses/${id}`, {
      method: 'DELETE'
    });
  },

  // Loans & Debts
  async getLoans(): Promise<Loan[]> {
    return request<Loan[]>('/loans');
  },

  async logLoanRepayment(dto: {
    loanId: number;
    paymentDate: string;
    totalPaid: number;
    principalComponent?: number;
    interestComponent?: number;
    repaymentType: string;
    bankAccountId?: number;
    notes?: string;
  }): Promise<any> {
    return request<any>('/loans/repayments', {
      method: 'POST',
      body: JSON.stringify(dto)
    });
  },

  // Bank Accounts
  async getBankAccounts(): Promise<BankAccount[]> {
    return request<BankAccount[]>('/bank-accounts');
  },

  async transferFunds(dto: {
    fromBankAccountId: number;
    toBankAccountId: number;
    amount: number;
    notes?: string;
  }): Promise<any> {
    return request<any>('/bank-accounts/transfer', {
      method: 'POST',
      body: JSON.stringify(dto)
    });
  },

  async adjustBalance(bankAccountId: number, adjustedBalance: number, notes?: string): Promise<any> {
    return request<any>(`/bank-accounts/${bankAccountId}/adjust`, {
      method: 'POST',
      body: JSON.stringify({ adjustedBalance, notes })
    });
  },

  // Categories & Metadata
  async getCategories(): Promise<ExpenseCategory[]> {
    return request<ExpenseCategory[]>('/categories');
  },

  async getPaymentMethods(): Promise<PaymentMethod[]> {
    return request<PaymentMethod[]>('/payment-methods');
  },

  // Budget & Profile
  async updateMonthlyIncome(monthlyIncome: number): Promise<any> {
    return request<any>('/auth/monthly-income', {
      method: 'PUT',
      body: JSON.stringify({ monthlyIncome })
    });
  },

  async updateBudgetConfig(dto: {
    salaryDay?: number;
    dailyBudgetMode?: 'dynamic' | 'custom';
    customDailyTarget?: number;
    targetSavings?: number;
  }): Promise<any> {
    return request<any>('/auth/budget-config', {
      method: 'PUT',
      body: JSON.stringify(dto)
    });
  }
};
