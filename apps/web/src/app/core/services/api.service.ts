import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type {
  BudgetStatusDto,
  CategoryDto,
  DashboardSummaryDto,
  PaginatedResponse,
  TransactionDto,
  TransactionType,
} from '@ledgerflow/shared';
import { Observable } from 'rxjs';

export interface TransactionFilterParams {
  month?: string;
  type?: TransactionType | '';
  categoryId?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface SaveTransactionPayload {
  categoryId: string;
  type: TransactionType;
  amountCents: number;
  description: string;
  occurredOn: string;
  notes?: string;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  getDashboardSummary(month: string): Observable<DashboardSummaryDto> {
    return this.http.get<DashboardSummaryDto>('/api/dashboard/summary', {
      params: { month },
    });
  }

  getCategories(type?: TransactionType): Observable<CategoryDto[]> {
    const params = type ? new HttpParams().set('type', type) : undefined;
    return this.http.get<CategoryDto[]>('/api/categories', { params });
  }

  createCategory(payload: {
    name: string;
    type: TransactionType;
    color: string;
  }): Observable<CategoryDto> {
    return this.http.post<CategoryDto>('/api/categories', payload);
  }

  deleteCategory(id: string): Observable<{ deleted: true; id: string }> {
    return this.http.delete<{ deleted: true; id: string }>(
      `/api/categories/${id}`,
    );
  }

  getTransactions(
    filters: TransactionFilterParams,
  ): Observable<PaginatedResponse<TransactionDto>> {
    let params = new HttpParams();
    if (filters.month) params = params.set('month', filters.month);
    if (filters.type) params = params.set('type', filters.type);
    if (filters.categoryId) params = params.set('categoryId', filters.categoryId);
    if (filters.search?.trim()) params = params.set('search', filters.search.trim());
    if (filters.page) params = params.set('page', String(filters.page));
    if (filters.limit) params = params.set('limit', String(filters.limit));

    return this.http.get<PaginatedResponse<TransactionDto>>(
      '/api/transactions',
      { params },
    );
  }

  createTransaction(payload: SaveTransactionPayload): Observable<TransactionDto> {
    return this.http.post<TransactionDto>('/api/transactions', payload);
  }

  updateTransaction(
    id: string,
    payload: Partial<SaveTransactionPayload>,
  ): Observable<TransactionDto> {
    return this.http.patch<TransactionDto>(`/api/transactions/${id}`, payload);
  }

  deleteTransaction(id: string): Observable<{ deleted: true; id: string }> {
    return this.http.delete<{ deleted: true; id: string }>(
      `/api/transactions/${id}`,
    );
  }

  getBudgets(month: string): Observable<BudgetStatusDto[]> {
    return this.http.get<BudgetStatusDto[]>('/api/budgets', {
      params: { month },
    });
  }

  upsertBudget(payload: {
    categoryId: string;
    month: string;
    limitCents: number;
  }): Observable<BudgetStatusDto> {
    return this.http.put<BudgetStatusDto>('/api/budgets', payload);
  }

  deleteBudget(id: string): Observable<{ deleted: true; id: string }> {
    return this.http.delete<{ deleted: true; id: string }>(`/api/budgets/${id}`);
  }
}
