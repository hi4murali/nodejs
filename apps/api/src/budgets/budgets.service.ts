import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TransactionType } from '@prisma/client';
import type { BudgetHealthStatus, BudgetStatusDto } from '@ledgerflow/shared';
import { computeMonthRange } from '../common/utils/month-range';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertBudgetDto } from './dto/upsert-budget.dto';

export function computeBudgetMetrics(
  limitCents: number,
  spentCents: number,
): {
  remainingCents: number;
  percentUsed: number;
  status: BudgetHealthStatus;
} {
  const remainingCents = limitCents - spentCents;
  const percentUsed =
    limitCents > 0 ? Math.round((spentCents / limitCents) * 100) : 0;

  let status: BudgetHealthStatus = 'ON_TRACK';
  if (spentCents > limitCents) {
    status = 'OVER_BUDGET';
  } else if (percentUsed >= 80) {
    status = 'WARNING';
  }

  return { remainingCents, percentUsed, status };
}

@Injectable()
export class BudgetsService {
  constructor(private readonly prisma: PrismaService) {}

  async findByMonth(userId: string, month: string): Promise<BudgetStatusDto[]> {
    const { start, end } = computeMonthRange(month);

    const [budgets, spentGroups] = await Promise.all([
      this.prisma.budget.findMany({
        where: { userId, month },
        include: {
          category: { select: { id: true, name: true, color: true } },
        },
        orderBy: { category: { name: 'asc' } },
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
    ]);

    const spentByCategory = new Map<string, number>();
    for (const group of spentGroups) {
      spentByCategory.set(group.categoryId, group._sum.amountCents ?? 0);
    }

    return budgets.map((budget) => {
      const spentCents = spentByCategory.get(budget.categoryId) ?? 0;
      const metrics = computeBudgetMetrics(budget.limitCents, spentCents);
      return {
        id: budget.id,
        categoryId: budget.categoryId,
        categoryName: budget.category.name,
        categoryColor: budget.category.color,
        month: budget.month,
        limitCents: budget.limitCents,
        spentCents,
        ...metrics,
      };
    });
  }

  async upsert(userId: string, dto: UpsertBudgetDto): Promise<BudgetStatusDto> {
    const category = await this.prisma.category.findFirst({
      where: { id: dto.categoryId, userId },
    });
    if (!category) {
      throw new NotFoundException('Category not found.');
    }
    if (category.type !== TransactionType.EXPENSE) {
      throw new BadRequestException(
        'Budgets can only be set for EXPENSE categories.',
      );
    }

    const saved = await this.prisma.budget.upsert({
      where: {
        userId_categoryId_month: {
          userId,
          categoryId: dto.categoryId,
          month: dto.month,
        },
      },
      update: { limitCents: dto.limitCents },
      create: {
        userId,
        categoryId: dto.categoryId,
        month: dto.month,
        limitCents: dto.limitCents,
      },
    });

    const { start, end } = computeMonthRange(dto.month);
    const agg = await this.prisma.transaction.aggregate({
      where: {
        userId,
        categoryId: dto.categoryId,
        type: TransactionType.EXPENSE,
        occurredOn: { gte: start, lt: end },
      },
      _sum: { amountCents: true },
    });

    const spentCents = agg._sum.amountCents ?? 0;
    const metrics = computeBudgetMetrics(saved.limitCents, spentCents);

    return {
      id: saved.id,
      categoryId: category.id,
      categoryName: category.name,
      categoryColor: category.color,
      month: saved.month,
      limitCents: saved.limitCents,
      spentCents,
      ...metrics,
    };
  }

  async remove(
    userId: string,
    id: string,
  ): Promise<{ deleted: true; id: string }> {
    const existing = await this.prisma.budget.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException('Budget not found.');
    }

    await this.prisma.budget.delete({ where: { id } });
    return { deleted: true, id };
  }
}
