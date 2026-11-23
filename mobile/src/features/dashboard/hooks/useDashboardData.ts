import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

export interface BankAccount {
  id: number;
  bankName: string;
  accountType: string;
  accountNumberMasked: string;
  currentBalance: number;
  isPrimarySalary?: boolean;
}

export interface MetricData {
  monthlyIncome: number;
  fixedMonthlyCommitments: number;
  spentThisMonth: number;
  safeToSpendMonth: number;
  dailyTarget: number;
  spentToday: number;
  remainingToday: number;
  dailySalaryRunway: number;
  remainingDaysToSalary: number;
  totalLiquid: number;
  vibe: {
    level: 'UNDER_TARGET' | 'NEAR_LIMIT' | 'BREACHED';
    title: string;
    subtitle: string;
  };
}

export interface ExpenseItem {
  id: number;
  amount: number;
  description: string;
  categoryId: number;
  categoryName: string;
  categoryIcon: string;
  expenseDate: string;
  paymentMethodName: string;
  bankAccountId?: number;
  bankName?: string;
}

export interface DashboardPayload {
  metrics: MetricData;
  bankAccounts: BankAccount[];
  recentExpenses: ExpenseItem[];
}

const INITIAL_DASHBOARD_DATA: DashboardPayload = {
  metrics: {
    monthlyIncome: 75000,
    fixedMonthlyCommitments: 18500,
    spentThisMonth: 24350,
    safeToSpendMonth: 32150,
    dailyTarget: 1450,
    spentToday: 420,
    remainingToday: 1030,
    dailySalaryRunway: 1148,
    remainingDaysToSalary: 28,
    totalLiquid: 84200,
    vibe: {
      level: 'UNDER_TARGET',
      title: '🎯 Disciplined & Crushing It!',
      subtitle: "You're under today's target by ₹1,030",
    },
  },
  bankAccounts: [
    {
      id: 1,
      bankName: 'HDFC Bank',
      accountType: 'Salary Account',
      accountNumberMasked: '••4821',
      currentBalance: 58400,
      isPrimarySalary: true,
    },
    {
      id: 2,
      bankName: 'ICICI Bank',
      accountType: 'Savings',
      accountNumberMasked: '••9012',
      currentBalance: 21800,
      isPrimarySalary: false,
    },
    {
      id: 3,
      bankName: 'Cash Wallet',
      accountType: 'Physical Cash',
      accountNumberMasked: 'Cash',
      currentBalance: 4000,
      isPrimarySalary: false,
    },
  ],
  recentExpenses: [
    {
      id: 101,
      amount: 420,
      description: 'Organic Groceries & Milk',
      categoryId: 2,
      categoryName: 'Grocery',
      categoryIcon: '🛒',
      expenseDate: new Date().toISOString().split('T')[0],
      paymentMethodName: 'UPI',
      bankAccountId: 1,
      bankName: 'HDFC Bank',
    },
    {
      id: 102,
      amount: 180,
      description: 'Morning Specialty Brew',
      categoryId: 1,
      categoryName: 'Food & Dining',
      categoryIcon: '☕',
      expenseDate: new Date().toISOString().split('T')[0],
      paymentMethodName: 'UPI',
      bankAccountId: 1,
      bankName: 'HDFC Bank',
    },
    {
      id: 103,
      amount: 1250,
      description: 'Weekly Fuel Top-up',
      categoryId: 4,
      categoryName: 'Fuel & Transit',
      categoryIcon: '⛽',
      expenseDate: new Date(Date.now() - 86400000).toISOString().split('T')[0],
      paymentMethodName: 'Debit Card',
      bankAccountId: 2,
      bankName: 'ICICI Bank',
    },
  ],
};

const DASHBOARD_QUERY_KEY = ['dashboard'];

export const useDashboardData = () => {
  const queryClient = useQueryClient();

  const query = useQuery<DashboardPayload>({
    queryKey: DASHBOARD_QUERY_KEY,
    queryFn: async () => {
      // In production, fetch from server API; falls back to hydrated cache
      try {
        const res = await fetch('http://localhost:5000/api/dashboard', {
          headers: { 'Cache-Control': 'no-cache' },
        });
        if (res.ok) {
          const json = await res.json();
          if (json.data) return json.data;
        }
      } catch (err) {
        // Fallback for offline / demo mode
      }
      return INITIAL_DASHBOARD_DATA;
    },
    staleTime: 1000 * 60 * 2, // 2 minutes
  });

  // Optimistic Add Expense Mutation
  const addExpenseMutation = useMutation({
    mutationFn: async (newExpense: Omit<ExpenseItem, 'id'>) => {
      // Simulate API delay
      await new Promise((resolve) => setTimeout(resolve, 300));
      return {
        ...newExpense,
        id: Date.now(),
      };
    },
    onMutate: async (newExpense) => {
      await queryClient.cancelQueries({ queryKey: DASHBOARD_QUERY_KEY });
      const previousData = queryClient.getQueryData<DashboardPayload>(DASHBOARD_QUERY_KEY);

      if (previousData) {
        const optimisticItem: ExpenseItem = {
          ...newExpense,
          id: Date.now(),
        };

        const updatedSpentToday = previousData.metrics.spentToday + newExpense.amount;
        const updatedRemaining = previousData.metrics.dailyTarget - updatedSpentToday;

        queryClient.setQueryData<DashboardPayload>(DASHBOARD_QUERY_KEY, {
          ...previousData,
          metrics: {
            ...previousData.metrics,
            spentToday: updatedSpentToday,
            remainingToday: updatedRemaining,
            spentThisMonth: previousData.metrics.spentThisMonth + newExpense.amount,
            safeToSpendMonth: previousData.metrics.safeToSpendMonth - newExpense.amount,
            totalLiquid: previousData.metrics.totalLiquid - newExpense.amount,
            vibe: {
              level: updatedRemaining >= 0 ? 'UNDER_TARGET' : 'BREACHED',
              title: updatedRemaining >= 0 ? '🎯 Disciplined & Crushing It!' : '⚠️ Daily Limit Exceeded',
              subtitle: updatedRemaining >= 0
                ? `You're under target by ₹${updatedRemaining}`
                : `Over daily target by ₹${Math.abs(updatedRemaining)}`,
            },
          },
          bankAccounts: previousData.bankAccounts.map((acc) =>
            acc.id === newExpense.bankAccountId
              ? { ...acc, currentBalance: acc.currentBalance - newExpense.amount }
              : acc
          ),
          recentExpenses: [optimisticItem, ...previousData.recentExpenses],
        });
      }

      return { previousData };
    },
    onError: (_err, _newExpense, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(DASHBOARD_QUERY_KEY, context.previousData);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEY });
    },
  });

  return {
    ...query,
    addExpense: addExpenseMutation.mutateAsync,
    isAdding: addExpenseMutation.isPending,
  };
};
