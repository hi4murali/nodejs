import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { TransactionType } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import type { AuthResponse, UserProfile } from '@ledgerflow/shared';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

const DEFAULT_STARTER_CATEGORIES: Array<{
  name: string;
  type: TransactionType;
  color: string;
}> = [
  { name: 'Salary', type: TransactionType.INCOME, color: '#10b981' },
  { name: 'Groceries', type: TransactionType.EXPENSE, color: '#f59e0b' },
  { name: 'Housing', type: TransactionType.EXPENSE, color: '#6366f1' },
  { name: 'Transport', type: TransactionType.EXPENSE, color: '#3b82f6' },
  { name: 'Dining', type: TransactionType.EXPENSE, color: '#ef4444' },
  { name: 'Utilities', type: TransactionType.EXPENSE, color: '#8b5cf6' },
];

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResponse> {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email,
          passwordHash,
          name: dto.name.trim(),
          currency: 'USD',
        },
      });

      await tx.category.createMany({
        data: DEFAULT_STARTER_CATEGORIES.map((cat) => ({
          userId: created.id,
          name: cat.name,
          type: cat.type,
          color: cat.color,
        })),
      });

      return created;
    });

    const accessToken = await this.signToken(user.id, user.email);
    return {
      accessToken,
      user: this.toProfile(user),
    };
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const accessToken = await this.signToken(user.id, user.email);
    return {
      accessToken,
      user: this.toProfile(user),
    };
  }

  async getProfile(userId: string): Promise<UserProfile> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found.');
    }
    return this.toProfile(user);
  }

  private signToken(userId: string, email: string): Promise<string> {
    return this.jwtService.signAsync({ sub: userId, email });
  }

  private toProfile(user: {
    id: string;
    email: string;
    name: string;
    currency: string;
    createdAt: Date;
  }): UserProfile {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      currency: user.currency,
      createdAt: user.createdAt.toISOString(),
    };
  }
}
