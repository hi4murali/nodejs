import { Injectable, signal } from '@angular/core';
import { getCurrentMonthKey } from '@ledgerflow/shared';

@Injectable({ providedIn: 'root' })
export class MonthStateService {
  readonly selectedMonth = signal<string>(getCurrentMonthKey());

  setMonth(month: string): void {
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      this.selectedMonth.set(month);
    }
  }
}
