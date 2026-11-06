// ============================================================================
// OFFLINE SYNC SERVICE (PWA Capability)
// Queues offline transactions in LocalStorage and syncs on network recovery
// ============================================================================

import { CreateExpenseDTO } from '@expense-tracker/shared';

const OFFLINE_QUEUE_KEY = 'offline_pending_expenses_queue';

export interface OfflinePendingExpense extends CreateExpenseDTO {
  localId: string;
  queuedAt: string;
}

export function getOfflineQueue(): OfflinePendingExpense[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

export function queueOfflineExpense(expense: CreateExpenseDTO): OfflinePendingExpense {
  const queue = getOfflineQueue();
  const pending: OfflinePendingExpense = {
    ...expense,
    localId: `offline_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    queuedAt: new Date().toISOString()
  };
  queue.push(pending);
  localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
  return pending;
}

export function clearOfflineQueue(): void {
  localStorage.removeItem(OFFLINE_QUEUE_KEY);
}

export async function flushOfflineQueue(syncApiFn: (expenses: OfflinePendingExpense[]) => Promise<any>): Promise<number> {
  const queue = getOfflineQueue();
  if (queue.length === 0) return 0;

  try {
    const result = await syncApiFn(queue);
    if (result && result.success) {
      clearOfflineQueue();
      return queue.length;
    }
  } catch (err) {
    console.warn('Failed to flush offline queue:', err);
  }
  return 0;
}
