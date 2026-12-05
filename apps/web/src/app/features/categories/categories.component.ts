import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { type CategoryDto, type TransactionType } from '@ledgerflow/shared';
import { ApiService } from '../../core/services/api.service';
import { extractApiErrorMessage } from '../../core/utils/http-error.util';

const PRESET_COLORS = [
  '#6366f1',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
];

@Component({
  selector: 'app-categories',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Categories</h1>
        <p class="page-subtitle">
          Organize income sources and expense buckets
        </p>
      </div>
    </div>

    @if (error()) {
      <div class="alert alert-error" role="alert">{{ error() }}</div>
    }

    <div class="categories-layout">
      <section class="card" aria-labelledby="add-cat-heading">
        <h2 id="add-cat-heading" class="card-title">Add Category</h2>

        <form [formGroup]="form" (ngSubmit)="createCategory()" novalidate>
          <div class="form-field">
            <label for="cat-name">Category name</label>
            <input
              id="cat-name"
              type="text"
              class="form-control"
              formControlName="name"
              placeholder="e.g. Subscriptions"
              [attr.aria-invalid]="submitted() && form.controls.name.invalid ? 'true' : null"
            />
            @if (submitted() && form.controls.name.invalid) {
              <span class="field-error">Category name is required.</span>
            }
          </div>

          <fieldset class="type-fieldset">
            <legend>Category type</legend>
            <div class="radio-row">
              <label class="radio-choice">
                <input
                  type="radio"
                  name="type"
                  value="EXPENSE"
                  formControlName="type"
                />
                Expense
              </label>
              <label class="radio-choice">
                <input
                  type="radio"
                  name="type"
                  value="INCOME"
                  formControlName="type"
                />
                Income
              </label>
            </div>
          </fieldset>

          <div class="form-field">
            <label for="cat-color">Color</label>
            <div class="color-swatches">
              @for (swatch of presetColors; track swatch) {
                <button
                  type="button"
                  class="swatch-btn"
                  [style.background]="swatch"
                  [class.selected]="form.controls.color.value === swatch"
                  [attr.aria-label]="'Select color ' + swatch"
                  [attr.aria-pressed]="form.controls.color.value === swatch"
                  (click)="form.controls.color.setValue(swatch)"
                ></button>
              }
              <input
                id="cat-color"
                type="color"
                class="color-picker"
                formControlName="color"
              />
            </div>
          </div>

          <button type="submit" class="btn btn-primary" [disabled]="saving()">
            {{ saving() ? 'Adding...' : 'Add category' }}
          </button>
        </form>
      </section>

      <div class="category-groups">
        <section class="card" aria-labelledby="expense-cats-heading">
          <h2 id="expense-cats-heading" class="card-title">
            Expense Categories
          </h2>
          @if (expenseCategories().length === 0) {
            <p class="empty-state">No expense categories yet.</p>
          } @else {
            <ul class="cat-list">
              @for (cat of expenseCategories(); track cat.id) {
                <li class="cat-row">
                  <span class="cat-label">
                    <span
                      class="color-dot"
                      [style.background]="cat.color"
                    ></span>
                    <strong>{{ cat.name }}</strong>
                  </span>
                  <button
                    type="button"
                    class="btn btn-danger btn-sm"
                    [attr.aria-label]="'Delete ' + cat.name"
                    (click)="deleteCategory(cat)"
                  >
                    Delete
                  </button>
                </li>
              }
            </ul>
          }
        </section>

        <section class="card" aria-labelledby="income-cats-heading">
          <h2 id="income-cats-heading" class="card-title">
            Income Categories
          </h2>
          @if (incomeCategories().length === 0) {
            <p class="empty-state">No income categories yet.</p>
          } @else {
            <ul class="cat-list">
              @for (cat of incomeCategories(); track cat.id) {
                <li class="cat-row">
                  <span class="cat-label">
                    <span
                      class="color-dot"
                      [style.background]="cat.color"
                    ></span>
                    <strong>{{ cat.name }}</strong>
                  </span>
                  <button
                    type="button"
                    class="btn btn-danger btn-sm"
                    [attr.aria-label]="'Delete ' + cat.name"
                    (click)="deleteCategory(cat)"
                  >
                    Delete
                  </button>
                </li>
              }
            </ul>
          }
        </section>
      </div>
    </div>
  `,
  styleUrl: './categories.component.css',
})
export class CategoriesComponent {
  private readonly api = inject(ApiService);
  private readonly fb = inject(FormBuilder);

  readonly presetColors = PRESET_COLORS;
  readonly categories = signal<CategoryDto[]>([]);
  readonly expenseCategories = computed(() =>
    this.categories().filter((c) => c.type === 'EXPENSE'),
  );
  readonly incomeCategories = computed(() =>
    this.categories().filter((c) => c.type === 'INCOME'),
  );

  readonly saving = signal(false);
  readonly submitted = signal(false);
  readonly error = signal('');

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(40)]],
    type: ['EXPENSE' as TransactionType, [Validators.required]],
    color: ['#6366f1', [Validators.required]],
  });

  constructor() {
    this.loadCategories();
  }

  createCategory(): void {
    this.submitted.set(true);
    this.error.set('');

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    this.saving.set(true);
    this.api
      .createCategory({
        name: raw.name.trim(),
        type: raw.type,
        color: raw.color,
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.submitted.set(false);
          this.form.patchValue({ name: '' });
          this.loadCategories();
        },
        error: (err) => {
          this.saving.set(false);
          this.error.set(
            extractApiErrorMessage(err, 'Failed to create category.'),
          );
        },
      });
  }

  deleteCategory(cat: CategoryDto): void {
    this.error.set('');
    this.api.deleteCategory(cat.id).subscribe({
      next: () => this.loadCategories(),
      error: (err) =>
        this.error.set(
          extractApiErrorMessage(err, 'Failed to delete category.'),
        ),
    });
  }

  private loadCategories(): void {
    this.api.getCategories().subscribe({
      next: (cats) => this.categories.set(cats),
      error: (err) =>
        this.error.set(extractApiErrorMessage(err, 'Failed to load categories.')),
    });
  }
}
