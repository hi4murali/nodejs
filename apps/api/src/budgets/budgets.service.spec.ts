import { BadRequestException, NotFoundException } from '@nestjs/common';
import { TransactionType } from '@prisma/client';
import { BudgetsService, computeBudgetMetrics } from './budgets.service';

describe('computeBudgetMetrics', () => {
  it('returns ON_TRACK when spending is under 80%', () => {
    expect(computeBudgetMetrics(20000, 15000)).toEqual({
      remainingCents: 5000,
      percentUsed: 75,
      status: 'ON_TRACK',
    });
  });

  it('returns WARNING when spending reaches 80% up to 100%', () => {
    expect(computeBudgetMetrics(50000, 40000)).toEqual({
      remainingCents: 10000,
      percentUsed: 80,
      status: 'WARNING',
    });

    expect(computeBudgetMetrics(50000, 50000)).toEqual({
      remainingCents: 0,
      percentUsed: 100,
      status: 'WARNING',
    });
  });

  it('returns OVER_BUDGET when spending exceeds limit', () => {
    expect(computeBudgetMetrics(20000, 23000)).toEqual({
      remainingCents: -3000,
      percentUsed: 115,
      status: 'OVER_BUDGET',
    });
  });
});

describe('BudgetsService', () => {
  const mockPrisma = {
    category: {
      findFirst: jest.fn(),
    },
    budget: {
      findMany: jest.fn(),
      upsert: jest.fn(),
      findFirst: jest.fn(),
      delete: jest.fn(),
    },
    transaction: {
      groupBy: jest.fn(),
      aggregate: jest.fn(),
    },
  };

  let service: BudgetsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new BudgetsService(mockPrisma as never);
  });

  it('rejects setting a budget on an INCOME category', async () => {
    mockPrisma.category.findFirst.mockResolvedValue({
      id: 'cat-1',
      userId: 'user-1',
      name: 'Salary',
      type: TransactionType.INCOME,
      color: '#10b981',
    });

    await expect(
      service.upsert('user-1', {
        categoryId: 'cat-1',
        month: '2026-12',
        limitCents: 50000,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('throws NotFoundException when category does not belong to user', async () => {
    mockPrisma.category.findFirst.mockResolvedValue(null);

    await expect(
      service.upsert('user-1', {
        categoryId: 'missing',
        month: '2026-12',
        limitCents: 50000,
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('computes WARNING and OVER_BUDGET statuses across monthly budgets', async () => {
    mockPrisma.budget.findMany.mockResolvedValue([
      {
        id: 'b1',
        categoryId: 'c1',
        month: '2026-12',
        limitCents: 10000,
        category: { id: 'c1', name: 'Groceries', color: '#f59e0b' },
      },
      {
        id: 'b2',
        categoryId: 'c2',
        month: '2026-12',
        limitCents: 10000,
        category: { id: 'c2', name: 'Dining', color: '#ef4444' },
      },
    ]);

    mockPrisma.transaction.groupBy.mockResolvedValue([
      { categoryId: 'c1', _sum: { amountCents: 8500 } },
      { categoryId: 'c2', _sum: { amountCents: 12000 } },
    ]);

    const result = await service.findByMonth('user-1', '2026-12');
    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      categoryName: 'Groceries',
      spentCents: 8500,
      remainingCents: 1500,
      percentUsed: 85,
      status: 'WARNING',
    });
    expect(result[1]).toMatchObject({
      categoryName: 'Dining',
      spentCents: 12000,
      remainingCents: -2000,
      percentUsed: 120,
      status: 'OVER_BUDGET',
    });
  });
});
