import { BadRequestException } from '@nestjs/common';

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * Computes UTC half-open [start, end) date bounds for a YYYY-MM month string.
 */
export function computeMonthRange(month: string): { start: Date; end: Date } {
  if (!MONTH_PATTERN.test(month)) {
    throw new BadRequestException(
      `Invalid month format "${month}". Expected YYYY-MM.`,
    );
  }
  const [year, monthNum] = month.split('-').map(Number);
  return {
    start: new Date(Date.UTC(year, monthNum - 1, 1)),
    end: new Date(Date.UTC(year, monthNum, 1)),
  };
}
