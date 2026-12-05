import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { PrismaService } from '../src/prisma/prisma.service';

describe('LedgerFlow API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const testDbUrl =
    process.env.TEST_DATABASE_URL ||
    'postgresql://ledger:ledger_secret@localhost:5434/ledger_test?schema=public';

  beforeAll(async () => {
    process.env.DATABASE_URL = testDbUrl;
    process.env.JWT_SECRET =
      process.env.JWT_SECRET || 'api-integration-test-secret-32chars';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());

    await app.init();
    prisma = app.get(PrismaService);

    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE budgets, transactions, categories, users RESTART IDENTITY CASCADE',
    );
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/health returns database ok', async () => {
    const res = await request(app.getHttpServer()).get('/api/health').expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('up');
  });

  it('rejects unauthenticated requests with 401', async () => {
    await request(app.getHttpServer()).get('/api/categories').expect(401);
    await request(app.getHttpServer()).get('/api/dashboard/summary').expect(401);
  });

  it('exercises full auth, categories, transactions, budgets, and dashboard flow', async () => {
    // 1. Register user
    const registerRes = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: 'api-test@ledgerflow.dev',
        password: 'Password123!',
        name: 'Integration User',
      })
      .expect(201);

    expect(registerRes.body.accessToken).toBeTruthy();
    expect(registerRes.body.user.email).toBe('api-test@ledgerflow.dev');

    // 2. Login and fetch profile
    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: 'api-test@ledgerflow.dev',
        password: 'Password123!',
      })
      .expect(201);

    const token: string = loginRes.body.accessToken;
    const authHeader = { Authorization: `Bearer ${token}` };

    const meRes = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set(authHeader)
      .expect(200);
    expect(meRes.body.name).toBe('Integration User');

    // 3. Starter categories were seeded on registration
    const categoriesRes = await request(app.getHttpServer())
      .get('/api/categories')
      .set(authHeader)
      .expect(200);

    const salaryCategory = categoriesRes.body.find(
      (c: { name: string; type: string }) =>
        c.name === 'Salary' && c.type === 'INCOME',
    );
    expect(salaryCategory).toBeDefined();

    // 4. Create custom category & verify duplicate returns 409
    const createdCatRes = await request(app.getHttpServer())
      .post('/api/categories')
      .set(authHeader)
      .send({ name: 'Subscriptions', type: 'EXPENSE', color: '#ec4899' })
      .expect(201);
    const subCategoryId: string = createdCatRes.body.id;

    await request(app.getHttpServer())
      .post('/api/categories')
      .set(authHeader)
      .send({ name: 'Subscriptions', type: 'EXPENSE', color: '#ec4899' })
      .expect(409);

    // 5. Create income and expense transactions
    await request(app.getHttpServer())
      .post('/api/transactions')
      .set(authHeader)
      .send({
        categoryId: salaryCategory.id,
        type: 'INCOME',
        amountCents: 300000,
        description: 'Monthly Payroll',
        occurredOn: '2026-12-01',
      })
      .expect(201);

    const txRes = await request(app.getHttpServer())
      .post('/api/transactions')
      .set(authHeader)
      .send({
        categoryId: subCategoryId,
        type: 'EXPENSE',
        amountCents: 12000,
        description: 'Cloud Hosting',
        occurredOn: '2026-12-05',
      })
      .expect(201);
    const expenseTxId: string = txRes.body.id;

    // 6. Deleting an in-use category returns 409 Conflict
    const deleteInUseRes = await request(app.getHttpServer())
      .delete(`/api/categories/${subCategoryId}`)
      .set(authHeader)
      .expect(409);
    expect(deleteInUseRes.body.message).toContain('existing transactions');

    // 7. Upsert budget and verify dashboard aggregation (OVER_BUDGET)
    await request(app.getHttpServer())
      .put('/api/budgets')
      .set(authHeader)
      .send({
        categoryId: subCategoryId,
        month: '2026-12',
        limitCents: 10000,
      })
      .expect(200);

    const summaryRes = await request(app.getHttpServer())
      .get('/api/dashboard/summary?month=2026-12')
      .set(authHeader)
      .expect(200);

    expect(summaryRes.body.totalIncomeCents).toBe(300000);
    expect(summaryRes.body.totalExpenseCents).toBe(12000);
    expect(summaryRes.body.netBalanceCents).toBe(288000);
    expect(summaryRes.body.budgets[0]).toMatchObject({
      categoryName: 'Subscriptions',
      spentCents: 12000,
      limitCents: 10000,
      status: 'OVER_BUDGET',
    });

    // 8. Filter transactions by search & month
    const filteredRes = await request(app.getHttpServer())
      .get('/api/transactions?month=2026-12&type=EXPENSE&search=Cloud')
      .set(authHeader)
      .expect(200);
    expect(filteredRes.body.total).toBe(1);
    expect(filteredRes.body.items[0].description).toBe('Cloud Hosting');

    // 9. Delete transaction, then category deletion succeeds
    await request(app.getHttpServer())
      .delete(`/api/transactions/${expenseTxId}`)
      .set(authHeader)
      .expect(200);

    await request(app.getHttpServer())
      .delete(`/api/categories/${subCategoryId}`)
      .set(authHeader)
      .expect(200);
  });
});
