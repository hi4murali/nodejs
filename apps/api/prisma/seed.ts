import { PrismaClient, TransactionType } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { getCurrentMonthKey } from '@ledgerflow/shared';

const prisma = new PrismaClient();

export const STARTER_CATEGORIES: Array<{
  name: string;
  type: TransactionType;
  color: string;
}> = [
  { name: 'Salary', type: TransactionType.INCOME, color: '#10b981' },
  { name: 'Freelance', type: TransactionType.INCOME, color: '#06b6d4' },
  { name: 'Housing', type: TransactionType.EXPENSE, color: '#6366f1' },
  { name: 'Groceries', type: TransactionType.EXPENSE, color: '#f59e0b' },
  { name: 'Transport', type: TransactionType.EXPENSE, color: '#3b82f6' },
  { name: 'Dining', type: TransactionType.EXPENSE, color: '#ef4444' },
  { name: 'Utilities', type: TransactionType.EXPENSE, color: '#8b5cf6' },
  { name: 'Entertainment', type: TransactionType.EXPENSE, color: '#ec4899' },
];

function monthDate(monthKey: string, day: number): Date {
  const [year, month] = monthKey.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

async function main() {
  const passwordHash = await bcrypt.hash('DemoPass123!', 10);

  const demoUser = await prisma.user.upsert({
    where: { email: 'demo@ledgerflow.dev' },
    update: {
      name: 'Demo Account',
      passwordHash,
      currency: 'USD',
    },
    create: {
      email: 'demo@ledgerflow.dev',
      name: 'Demo Account',
      passwordHash,
      currency: 'USD',
    },
  });

  const categoryMap = new Map<string, string>();
  for (const cat of STARTER_CATEGORIES) {
    const saved = await prisma.category.upsert({
      where: {
        userId_name_type: {
          userId: demoUser.id,
          name: cat.name,
          type: cat.type,
        },
      },
      update: { color: cat.color },
      create: {
        userId: demoUser.id,
        name: cat.name,
        type: cat.type,
        color: cat.color,
      },
    });
    categoryMap.set(`${cat.type}:${cat.name}`, saved.id);
  }

  const currentMonth = getCurrentMonthKey();

  const budgetPlans = [
    { category: 'Housing', limitCents: 180000 },
    { category: 'Groceries', limitCents: 50000 },
    { category: 'Dining', limitCents: 20000 },
    { category: 'Transport', limitCents: 18000 },
    { category: 'Utilities', limitCents: 22000 },
  ];

  for (const plan of budgetPlans) {
    const categoryId = categoryMap.get(`EXPENSE:${plan.category}`);
    if (!categoryId) continue;
    await prisma.budget.upsert({
      where: {
        userId_categoryId_month: {
          userId: demoUser.id,
          categoryId,
          month: currentMonth,
        },
      },
      update: { limitCents: plan.limitCents },
      create: {
        userId: demoUser.id,
        categoryId,
        month: currentMonth,
        limitCents: plan.limitCents,
      },
    });
  }

  // Replace demo user's transactions for currentMonth so seed stays idempotent
  const [y, m] = currentMonth.split('-').map(Number);
  const start = new Date(Date.UTC(y, m - 1, 1));
  const end = new Date(Date.UTC(y, m, 1));

  await prisma.transaction.deleteMany({
    where: {
      userId: demoUser.id,
      occurredOn: { gte: start, lt: end },
    },
  });

  const transactions: Array<{
    type: TransactionType;
    category: string;
    amountCents: number;
    description: string;
    day: number;
    notes?: string;
  }> = [
    {
      type: TransactionType.INCOME,
      category: 'Salary',
      amountCents: 420000,
      description: 'Monthly Payroll Deposit',
      day: 1,
      notes: 'Primary net salary',
    },
    {
      type: TransactionType.INCOME,
      category: 'Freelance',
      amountCents: 65000,
      description: 'API Architecture Consulting',
      day: 8,
    },
    {
      type: TransactionType.EXPENSE,
      category: 'Housing',
      amountCents: 175000,
      description: 'Monthly Apartment Rent',
      day: 2,
    },
    {
      type: TransactionType.EXPENSE,
      category: 'Groceries',
      amountCents: 24500,
      description: 'Weekly Market & Produce',
      day: 4,
    },
    {
      type: TransactionType.EXPENSE,
      category: 'Groceries',
      amountCents: 18500,
      description: 'Fresh Pantry Restock',
      day: 11,
    },
    // Groceries total = 43000 / 50000 = 86% -> WARNING
    {
      type: TransactionType.EXPENSE,
      category: 'Dining',
      amountCents: 14500,
      description: 'Bistro Dinner',
      day: 6,
    },
    {
      type: TransactionType.EXPENSE,
      category: 'Dining',
      amountCents: 9500,
      description: 'Team Lunch & Coffee',
      day: 12,
    },
    // Dining total = 24000 / 20000 = 120% -> OVER_BUDGET
    {
      type: TransactionType.EXPENSE,
      category: 'Transport',
      amountCents: 8500,
      description: 'Monthly Transit Pass',
      day: 3,
    },
    {
      type: TransactionType.EXPENSE,
      category: 'Utilities',
      amountCents: 13200,
      description: 'Electricity & Fiber Internet',
      day: 7,
    },
    {
      type: TransactionType.EXPENSE,
      category: 'Entertainment',
      amountCents: 4800,
      description: 'Cinema & Streaming Bundle',
      day: 10,
    },
  ];

  await prisma.transaction.createMany({
    data: transactions.map((tx) => {
      const categoryId = categoryMap.get(`${tx.type}:${tx.category}`);
      if (!categoryId) {
        throw new Error(`Missing category ${tx.type}:${tx.category}`);
      }
      return {
        userId: demoUser.id,
        categoryId,
        type: tx.type,
        amountCents: tx.amountCents,
        description: tx.description,
        occurredOn: monthDate(currentMonth, tx.day),
        notes: tx.notes ?? null,
      };
    }),
  });

  console.log(
    `Seeded demo user (${demoUser.email}) for ${currentMonth} with ${transactions.length} transactions and ${budgetPlans.length} budgets.`,
  );
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
