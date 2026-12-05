import { Injectable } from '@nestjs/common';
import { TransactionType } from '@prisma/client';
import type { CategorySpendDto, DashboardSummaryDto } from '@ledgerflow/shared';
import { BudgetsService } from '../budgets/budgets.service';
import { computeMonthRange } from '../common/utils/month-range';
import { PrismaService } from '../prisma/prisma.service';
import { TransactionsService } from '../transactions/transactions.service';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly budgetsService: BudgetsService,
    private readonly transactionsService: TransactionsService,
  ) {}

  async getSummary(userId: string, month: string): Promise<DashboardSummaryDto> {
    const { start, end } = computeMonthRange(month);

    const [totalsByType, expenseByCategory, categories, budgets, recentRows] =
      await Promise.all([
        this.prisma.transaction.groupBy({
          by: ['type'],
          where: { userId, occurredOn: { gte: start, lt: end } },
          _sum: { amountCents: true },
        }),
        this.prisma.transaction.groupBy({
          by: ['categoryId'],
          where: {
            userId,
            type: TransactionType.EXPENSE,
            occurredOn: { gte: start, lt: end },
          },
          _sum: { amountCents: true },
        }),
        this.prisma.category.findMany({
          where: { userId },
          select: { id: true, name: true, color: true },
        }),
        this.budgetsService.findByMonth(userId, month),
        this.prisma.transaction.findMany({
          where: { userId, occurredOn: { gte: start, lt: end } },
          include: {
            category: {
              select: { id: true, name: true, color: true, type: true },
            },
          },
          orderBy: [{ occurredOn: 'desc' }, { createdAt: 'desc' }],
          take: 5,
        }),
      ]);

    let totalIncomeCents = 0;
    let totalExpenseCents = 0;
    for (const row of totalsByType) {
      const amount = row._sum.amountCents ?? 0;
      if (row.type === TransactionType.INCOME) {
        totalIncomeCents = amount;
      } else {
        totalExpenseCents = amount;
      }
    }

    const netBalanceCents = totalIncomeCents - totalExpenseCents;
    const savingsRatePercent =
      totalIncomeCents > 0
        ? Math.round((netBalanceCents / totalIncomeCents) * 100)
        : 0;

    const categoryMap = new Map(categories.map((cat) => [cat.id, cat]));
    const spendingByCategory: CategorySpendDto[] = expenseByCategory
      .map((entry) => {
        const cat = categoryMap.get(entry.categoryId);
        const totalCents = entry._sum.amountCents ?? 0;
        return {
          categoryId: entry.categoryId,
          categoryName: cat?.name ?? 'Unknown',
          categoryColor: cat?.color ?? '#6366f1',
          totalCents,
          percentOfExpenses:
            totalExpenseCents > 0
              ? Math.round((totalCents / totalExpenseCents) * 100)
              : 0,
        };
      })
      .sort((a, b) => b.totalCents - a.totalCents);

    return {
      month,
      totalIncomeCents,
      totalExpenseCents,
      netBalanceCents,
      savingsRatePercent,
      budgets,
      spendingByCategory,
      recentTransactions: recentRows.map((row) =>
        this.transactionsService.toDto(row),
      ),
    };
  }
}
