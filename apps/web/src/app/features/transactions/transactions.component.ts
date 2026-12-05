import {
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  type CategoryDto,
  type PaginatedResponse,
  type TransactionDto,
  type TransactionType,
  formatCents,
} from '@ledgerflow/shared';
import { ApiService } from '../../core/services/api.service';
import { MonthStateService } from '../../core/services/month-state.service';
import { extractApiErrorMessage } from '../../core/utils/http-error.util';

@Component({
  selector: 'app-transactions',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Transactions</h1>
        <p class="page-subtitle">
          Income and expenses for {{ monthState.selectedMonth() }}
        </p>
      </div>
      <button type="button" class="btn btn-primary" (click)="openAddDialog()">
        + Add transaction
      </button>
    </div>

    @if (error()) {
      <div class="alert alert-error" role="alert">{{ error() }}</div>
    }

    <section class="card filter-card">
      <search>
        <form class="filter-bar" (submit)="onSearchSubmit($event)">
          <div class="filter-group filter-search">
            <label for="tx-search">Search</label>
            <input
              id="tx-search"
              type="search"
              class="form-control"
              placeholder="Search description or notes"
              [value]="searchTerm()"
              (input)="onSearchInput($event)"
            />
          </div>

          <div class="filter-group">
            <label for="tx-filter-type">Type</label>
            <select
              id="tx-filter-type"
              class="form-control"
              [value]="filterType()"
              (change)="onFilterTypeChange($event)"
            >
              <option value="">All types</option>
              <option value="EXPENSE">Expense</option>
              <option value="INCOME">Income</option>
            </select>
          </div>

          <div class="filter-group">
            <label for="tx-filter-category">Category</label>
            <select
              id="tx-filter-category"
              class="form-control"
              [value]="filterCategoryId()"
              (change)="onFilterCategoryChange($event)"
            >
              <option value="">All categories</option>
              @for (cat of categories(); track cat.id) {
                <option [value]="cat.id">{{ cat.name }} ({{ cat.type }})</option>
              }
            </select>
          </div>

          <button type="submit" class="btn btn-secondary">Apply</button>
        </form>
      </search>
    </section>

    <section class="card">
      <h2 id="tx-table-caption" class="visually-hidden">
        Transactions table for {{ monthState.selectedMonth() }}
      </h2>

      @if (loading()) {
        <p class="empty-state" role="status">Loading transactions...</p>
      } @else if (pageData().items.length === 0) {
        <p class="empty-state">No matching transactions found.</p>
      } @else {
        <div
          tabindex="0"
          role="region"
          aria-labelledby="tx-table-caption"
          class="table-wrapper"
        >
          <table class="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Description</th>
                <th>Category</th>
                <th class="align-right">Amount</th>
                <th class="align-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (tx of pageData().items; track tx.id) {
                <tr>
                  <td class="num-tabular">{{ tx.occurredOn }}</td>
                  <th scope="row">
                    <div>{{ tx.description }}</div>
                    @if (tx.notes) {
                      <div class="tx-notes">{{ tx.notes }}</div>
                    }
                  </th>
                  <td>
                    <span class="cat-label">
                      <span
                        class="color-dot"
                        [style.background]="tx.category.color"
                      ></span>
                      {{ tx.category.name }}
                    </span>
                  </td>
                  <td class="align-right">
                    <span
                      [class.amount-income]="tx.type === 'INCOME'"
                      [class.amount-expense]="tx.type === 'EXPENSE'"
                    >
                      {{ tx.type === 'INCOME' ? '+' : '-' }}{{ formatMoney(tx.amountCents) }}
                    </span>
                  </td>
                  <td class="align-right">
                    <div class="row-actions">
                      <button
                        type="button"
                        class="btn btn-secondary btn-sm"
                        [attr.aria-label]="'Edit ' + tx.description"
                        (click)="openEditDialog(tx)"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        class="btn btn-danger btn-sm"
                        [attr.aria-label]="'Delete ' + tx.description"
                        (click)="openDeleteDialog(tx)"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <div class="pagination">
          <span class="field-hint">
            Showing page {{ pageData().page }} of {{ pageData().totalPages }} ({{
              pageData().total
            }} total)
          </span>
          <div class="row-actions">
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              [disabled]="pageData().page <= 1"
              (click)="goToPage(pageData().page - 1)"
            >
              Previous
            </button>
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              [disabled]="pageData().page >= pageData().totalPages"
              (click)="goToPage(pageData().page + 1)"
            >
              Next
            </button>
          </div>
        </div>
      }
    </section>

    <dialog
      #txDialog
      aria-labelledby="tx-dialog-title"
      (close)="onTxDialogClose()"
    >
      <div class="dialog-header">
        <h1 id="tx-dialog-title">
          {{ editingTx() ? 'Edit transaction' : 'Add transaction' }}
        </h1>
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          aria-label="Close dialog"
          (click)="closeTxDialog()"
        >
          Close
        </button>
      </div>

      <form class="dialog-body" [formGroup]="txForm" (ngSubmit)="saveTx()" novalidate>
        @if (dialogError()) {
          <div class="alert alert-error" role="alert">{{ dialogError() }}</div>
        }

        <fieldset class="type-fieldset">
          <legend>Transaction type</legend>
          <div class="radio-row">
            <label class="radio-choice">
              <input
                type="radio"
                name="type"
                value="EXPENSE"
                formControlName="type"
                (change)="onFormTypeChange('EXPENSE')"
              />
              Expense
            </label>
            <label class="radio-choice">
              <input
                type="radio"
                name="type"
                value="INCOME"
                formControlName="type"
                (change)="onFormTypeChange('INCOME')"
              />
              Income
            </label>
          </div>
        </fieldset>

        <div class="form-field">
          <label for="tx-category">Category</label>
          <select id="tx-category" class="form-control" formControlName="categoryId">
            @for (cat of formCategories(); track cat.id) {
              <option [value]="cat.id">{{ cat.name }}</option>
            }
          </select>
        </div>

        <div class="form-row-two">
          <div class="form-field">
            <label for="tx-amount">Amount ($)</label>
            <input
              id="tx-amount"
              type="number"
              step="0.01"
              min="0.01"
              inputmode="decimal"
              class="form-control"
              formControlName="amountDollars"
              autofocus
              [attr.aria-invalid]="txSubmitted() && txForm.controls.amountDollars.invalid ? 'true' : null"
            />
            @if (txSubmitted() && txForm.controls.amountDollars.invalid) {
              <span class="field-error">Enter an amount greater than 0.</span>
            }
          </div>

          <div class="form-field">
            <label for="tx-date">Date</label>
            <input
              id="tx-date"
              type="date"
              class="form-control"
              formControlName="occurredOn"
            />
          </div>
        </div>

        <div class="form-field">
          <label for="tx-description">Description</label>
          <input
            id="tx-description"
            type="text"
            class="form-control"
            formControlName="description"
            [attr.aria-invalid]="txSubmitted() && txForm.controls.description.invalid ? 'true' : null"
          />
          @if (txSubmitted() && txForm.controls.description.invalid) {
            <span class="field-error">Description is required.</span>
          }
        </div>

        <div class="form-field">
          <label for="tx-notes">Notes (optional)</label>
          <textarea
            id="tx-notes"
            class="form-control"
            formControlName="notes"
          ></textarea>
        </div>

        <div class="dialog-actions">
          <button
            type="button"
            class="btn btn-secondary"
            (click)="closeTxDialog()"
          >
            Cancel
          </button>
          <button type="submit" class="btn btn-primary" [disabled]="saving()">
            {{ saving() ? 'Saving...' : 'Save transaction' }}
          </button>
        </div>
      </form>
    </dialog>

    <dialog
      #deleteDialog
      aria-labelledby="delete-tx-title"
      (close)="onDeleteDialogClose()"
    >
      <div class="dialog-header">
        <h1 id="delete-tx-title">Delete transaction?</h1>
      </div>
      <div class="dialog-body">
        @if (pendingDelete(); as target) {
          <p>
            Are you sure you want to delete
            <strong>{{ target.description }}</strong>
            ({{ formatMoney(target.amountCents) }})?
          </p>
        }
        <div class="dialog-actions">
          <button
            type="button"
            class="btn btn-secondary"
            autofocus
            (click)="closeDeleteDialog()"
          >
            Cancel
          </button>
          <button
            type="button"
            class="btn btn-danger-solid"
            [disabled]="deleting()"
            (click)="confirmDelete()"
          >
            {{ deleting() ? 'Deleting...' : 'Delete transaction' }}
          </button>
        </div>
      </div>
    </dialog>
  `,
  styleUrl: './transactions.component.css',
})
export class TransactionsComponent {
  private readonly api = inject(ApiService);
  private readonly fb = inject(FormBuilder);
  readonly monthState = inject(MonthStateService);

  private readonly txDialogRef =
    viewChild<ElementRef<HTMLDialogElement>>('txDialog');
  private readonly deleteDialogRef =
    viewChild<ElementRef<HTMLDialogElement>>('deleteDialog');

  readonly categories = signal<CategoryDto[]>([]);
  readonly selectedFormType = signal<TransactionType>('EXPENSE');
  readonly formCategories = computed(() =>
    this.categories().filter((c) => c.type === this.selectedFormType()),
  );

  readonly pageData = signal<PaginatedResponse<TransactionDto>>({
    items: [],
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 1,
  });

  readonly searchTerm = signal('');
  readonly filterType = signal<TransactionType | ''>('');
  readonly filterCategoryId = signal('');
  readonly page = signal(1);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly deleting = signal(false);
  readonly txSubmitted = signal(false);
  readonly error = signal('');
  readonly dialogError = signal('');
  readonly editingTx = signal<TransactionDto | null>(null);
  readonly pendingDelete = signal<TransactionDto | null>(null);

  readonly txForm = this.fb.nonNullable.group({
    type: ['EXPENSE' as TransactionType, [Validators.required]],
    categoryId: ['', [Validators.required]],
    amountDollars: [null as number | null, [Validators.required, Validators.min(0.01)]],
    occurredOn: [this.defaultDateForMonth(), [Validators.required]],
    description: ['', [Validators.required, Validators.maxLength(120)]],
    notes: [''],
  });

  constructor() {
    this.loadCategories();
    effect(() => {
      const month = this.monthState.selectedMonth();
      const type = this.filterType();
      const categoryId = this.filterCategoryId();
      const currentPage = this.page();
      this.loadTransactions(month, type, categoryId, this.searchTerm(), currentPage);
    });
  }

  formatMoney(cents: number): string {
    return formatCents(cents);
  }

  onSearchInput(event: Event): void {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }

  onSearchSubmit(event: Event): void {
    event.preventDefault();
    this.page.set(1);
    this.loadTransactions(
      this.monthState.selectedMonth(),
      this.filterType(),
      this.filterCategoryId(),
      this.searchTerm(),
      1,
    );
  }

  onFilterTypeChange(event: Event): void {
    this.filterType.set(
      (event.target as HTMLSelectElement).value as TransactionType | '',
    );
    this.page.set(1);
  }

  onFilterCategoryChange(event: Event): void {
    this.filterCategoryId.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
  }

  goToPage(nextPage: number): void {
    this.page.set(nextPage);
  }

  onFormTypeChange(type: TransactionType): void {
    this.selectedFormType.set(type);
    const matching = this.categories().filter((c) => c.type === type);
    this.txForm.controls.categoryId.setValue(matching[0]?.id ?? '');
  }

  openAddDialog(): void {
    this.editingTx.set(null);
    this.txSubmitted.set(false);
    this.dialogError.set('');
    this.selectedFormType.set('EXPENSE');
    const expenseCats = this.categories().filter((c) => c.type === 'EXPENSE');

    this.txForm.reset({
      type: 'EXPENSE',
      categoryId: expenseCats[0]?.id ?? '',
      amountDollars: null,
      occurredOn: this.defaultDateForMonth(),
      description: '',
      notes: '',
    });

    this.txDialogRef()?.nativeElement.showModal();
  }

  openEditDialog(tx: TransactionDto): void {
    this.editingTx.set(tx);
    this.txSubmitted.set(false);
    this.dialogError.set('');
    this.selectedFormType.set(tx.type);

    this.txForm.reset({
      type: tx.type,
      categoryId: tx.categoryId,
      amountDollars: Number((tx.amountCents / 100).toFixed(2)),
      occurredOn: tx.occurredOn,
      description: tx.description,
      notes: tx.notes ?? '',
    });

    this.txDialogRef()?.nativeElement.showModal();
  }

  closeTxDialog(): void {
    this.txDialogRef()?.nativeElement.close();
  }

  onTxDialogClose(): void {
    const dialog = this.txDialogRef()?.nativeElement;
    if (dialog) dialog.returnValue = '';
  }

  saveTx(): void {
    this.txSubmitted.set(true);
    this.dialogError.set('');

    if (this.txForm.invalid) {
      this.txForm.markAllAsTouched();
      return;
    }

    const raw = this.txForm.getRawValue();
    const amountCents = Math.round(Number(raw.amountDollars) * 100);
    if (!Number.isFinite(amountCents) || amountCents < 1) {
      this.dialogError.set('Amount must be at least $0.01.');
      return;
    }

    const payload = {
      type: raw.type,
      categoryId: raw.categoryId,
      amountCents,
      occurredOn: raw.occurredOn,
      description: raw.description.trim(),
      notes: raw.notes.trim() || undefined,
    };

    this.saving.set(true);
    const editing = this.editingTx();
    const obs = editing
      ? this.api.updateTransaction(editing.id, payload)
      : this.api.createTransaction(payload);

    obs.subscribe({
      next: () => {
        this.saving.set(false);
        this.closeTxDialog();
        this.loadTransactions(
          this.monthState.selectedMonth(),
          this.filterType(),
          this.filterCategoryId(),
          this.searchTerm(),
          this.page(),
        );
      },
      error: (err) => {
        this.saving.set(false);
        this.dialogError.set(
          extractApiErrorMessage(err, 'Failed to save transaction.'),
        );
      },
    });
  }

  openDeleteDialog(tx: TransactionDto): void {
    this.pendingDelete.set(tx);
    this.deleteDialogRef()?.nativeElement.showModal();
  }

  closeDeleteDialog(): void {
    this.deleteDialogRef()?.nativeElement.close();
  }

  onDeleteDialogClose(): void {
    const dialog = this.deleteDialogRef()?.nativeElement;
    if (dialog) dialog.returnValue = '';
    this.pendingDelete.set(null);
  }

  confirmDelete(): void {
    const target = this.pendingDelete();
    if (!target) return;

    this.deleting.set(true);
    this.api.deleteTransaction(target.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.closeDeleteDialog();
        this.loadTransactions(
          this.monthState.selectedMonth(),
          this.filterType(),
          this.filterCategoryId(),
          this.searchTerm(),
          this.page(),
        );
      },
      error: (err) => {
        this.deleting.set(false);
        this.closeDeleteDialog();
        this.error.set(
          extractApiErrorMessage(err, 'Failed to delete transaction.'),
        );
      },
    });
  }

  private defaultDateForMonth(): string {
    const active = this.monthState.selectedMonth();
    const today = new Date().toISOString().slice(0, 10);
    return today.startsWith(active) ? today : `${active}-01`;
  }

  private loadCategories(): void {
    this.api.getCategories().subscribe({
      next: (cats) => this.categories.set(cats),
      error: (err) =>
        this.error.set(extractApiErrorMessage(err, 'Failed to load categories.')),
    });
  }

  private loadTransactions(
    month: string,
    type: TransactionType | '',
    categoryId: string,
    search: string,
    page: number,
  ): void {
    this.loading.set(true);
    this.error.set('');
    this.api
      .getTransactions({ month, type, categoryId, search, page, limit: 20 })
      .subscribe({
        next: (res) => {
          this.pageData.set(res);
          this.loading.set(false);
        },
        error: (err) => {
          this.error.set(
            extractApiErrorMessage(err, 'Failed to load transactions.'),
          );
          this.loading.set(false);
        },
      });
  }
}
