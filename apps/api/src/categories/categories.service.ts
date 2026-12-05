import { Injectable, NotFoundException } from '@nestjs/common';
import { TransactionType } from '@prisma/client';
import type { CategoryDto } from '@ledgerflow/shared';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId: string, type?: TransactionType): Promise<CategoryDto[]> {
    const categories = await this.prisma.category.findMany({
      where: {
        userId,
        ...(type ? { type } : {}),
      },
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
    });

    return categories.map((cat) => this.toDto(cat));
  }

  async create(userId: string, dto: CreateCategoryDto): Promise<CategoryDto> {
    const created = await this.prisma.category.create({
      data: {
        userId,
        name: dto.name.trim(),
        type: dto.type,
        color: dto.color ?? '#6366f1',
      },
    });
    return this.toDto(created);
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateCategoryDto,
  ): Promise<CategoryDto> {
    const existing = await this.prisma.category.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException('Category not found.');
    }

    const updated = await this.prisma.category.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.color !== undefined ? { color: dto.color } : {}),
      },
    });

    return this.toDto(updated);
  }

  async remove(userId: string, id: string): Promise<{ deleted: true; id: string }> {
    const existing = await this.prisma.category.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException('Category not found.');
    }

    await this.prisma.category.delete({ where: { id } });
    return { deleted: true, id };
  }

  private toDto(cat: {
    id: string;
    name: string;
    type: TransactionType;
    color: string;
    createdAt: Date;
  }): CategoryDto {
    return {
      id: cat.id,
      name: cat.name,
      type: cat.type,
      color: cat.color,
      createdAt: cat.createdAt.toISOString(),
    };
  }
}
