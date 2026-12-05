import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, TransactionType } from '@prisma/client';
import type { PaginatedResponse, TransactionDto } from '@ledgerflow/shared';
import { computeMonthRange } from '../common/utils/month-range';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { QueryTransactionsDto } from './dto/query-transactions.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';

@Injectable()
export class TransactionsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    userId: string,
    query: QueryTransactionsDto,
  ): Promise<PaginatedResponse<TransactionDto>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.TransactionWhereInput = { userId };

    if (query.month) {
      const { start, end } = computeMonthRange(query.month);
      where.occurredOn = { gte: start, lt: end };
    }
    if (query.type) {
      where.type = query.type;
    }
    if (query.categoryId) {
      where.categoryId = query.categoryId;
    }
    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { description: { contains: term, mode: 'insensitive' } },
        { notes: { contains: term, mode: 'insensitive' } },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.transaction.findMany({
        where,
        include: {
          category: {
            select: { id: true, name: true, color: true, type: true },
          },
        },
        orderBy: [{ occurredOn: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      this.prisma.transaction.count({ where }),
    ]);

    return {
      items: rows.map((row) => this.toDto(row)),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  async create(
    userId: string,
    dto: CreateTransactionDto,
  ): Promise<TransactionDto> {
    await this.assertValidCategory(userId, dto.categoryId, dto.type);

    const created = await this.prisma.transaction.create({
      data: {
        userId,
        categoryId: dto.categoryId,
        type: dto.type,
        amountCents: dto.amountCents,
        description: dto.description.trim(),
        occurredOn: this.parseDateOnly(dto.occurredOn),
        notes: dto.notes?.trim() || null,
      },
      include: {
        category: {
          select: { id: true, name: true, color: true, type: true },
        },
      },
    });

    return this.toDto(created);
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateTransactionDto,
  ): Promise<TransactionDto> {
    const existing = await this.prisma.transaction.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException('Transaction not found.');
    }

    const nextCategoryId = dto.categoryId ?? existing.categoryId;
    const nextType = dto.type ?? existing.type;
    await this.assertValidCategory(userId, nextCategoryId, nextType);

    const updated = await this.prisma.transaction.update({
      where: { id },
      data: {
        categoryId: nextCategoryId,
        type: nextType,
        ...(dto.amountCents !== undefined ? { amountCents: dto.amountCents } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() }
          : {}),
        ...(dto.occurredOn !== undefined
          ? { occurredOn: this.parseDateOnly(dto.occurredOn) }
          : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes.trim() || null } : {}),
      },
      include: {
        category: {
          select: { id: true, name: true, color: true, type: true },
        },
      },
    });

    return this.toDto(updated);
  }

  async remove(
    userId: string,
    id: string,
  ): Promise<{ deleted: true; id: string }> {
    const existing = await this.prisma.transaction.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException('Transaction not found.');
    }

    await this.prisma.transaction.delete({ where: { id } });
    return { deleted: true, id };
  }

  toDto(row: {
    id: string;
    categoryId: string;
    type: TransactionType;
    amountCents: number;
    description: string;
    occurredOn: Date;
    notes: string | null;
    createdAt: Date;
    category: {
      id: string;
      name: string;
      color: string;
      type: TransactionType;
    };
  }): TransactionDto {
    return {
      id: row.id,
      categoryId: row.categoryId,
      category: row.category,
      type: row.type,
      amountCents: row.amountCents,
      description: row.description,
      occurredOn: row.occurredOn.toISOString().slice(0, 10),
      notes: row.notes,
      createdAt: row.createdAt.toISOString(),
    };
  }

  private async assertValidCategory(
    userId: string,
    categoryId: string,
    type: TransactionType,
  ): Promise<void> {
    const category = await this.prisma.category.findFirst({
      where: { id: categoryId, userId },
    });
    if (!category) {
      throw new NotFoundException('Category not found.');
    }
    if (category.type !== type) {
      throw new BadRequestException(
        `Category "${category.name}" is of type ${category.type} and cannot be used for ${type} transactions.`,
      );
    }
  }

  private parseDateOnly(value: string): Date {
    const datePart = value.slice(0, 10);
    return new Date(`${datePart}T00:00:00.000Z`);
  }
}
