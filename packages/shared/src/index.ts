export type TransactionType = 'INCOME' | 'EXPENSE';

export type BudgetHealthStatus = 'ON_TRACK' | 'WARNING' | 'OVER_BUDGET';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  currency: string;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  user: UserProfile;
}

export interface CategoryDto {
  id: string;
  name: string;
  type: TransactionType;
  color: string;
  createdAt: string;
}

export interface TransactionCategorySummary {
  id: string;
  name: string;
  color: string;
  type: TransactionType;
}

export interface TransactionDto {
  id: string;
  categoryId: string;
  category: TransactionCategorySummary;
  type: TransactionType;
  amountCents: number;
  description: string;
  occurredOn: string;
  notes: string | null;
  createdAt: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface BudgetStatusDto {
  id: string;
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  month: string;
  limitCents: number;
  spentCents: number;
  remainingCents: number;
  percentUsed: number;
  status: BudgetHealthStatus;
}

export interface CategorySpendDto {
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  totalCents: number;
  percentOfExpenses: number;
}

export interface DashboardSummaryDto {
  month: string;
  totalIncomeCents: number;
  totalExpenseCents: number;
  netBalanceCents: number;
  savingsRatePercent: number;
  budgets: BudgetStatusDto[];
  spendingByCategory: CategorySpendDto[];
  recentTransactions: TransactionDto[];
}

export interface ApiErrorResponse {
  statusCode: number;
  error: string;
  message: string | string[];
  path: string;
  timestamp: string;
}

/**
 * Formats integer cents into a localized currency string (e.g. 12345 -> "$123.45").
 */
export function formatCents(cents: number, currency = 'USD'): string {
  const value = cents / 100;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

/**
 * Returns the YYYY-MM month key in local/UTC calendar terms for the provided date.
 */
export function getCurrentMonthKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}
