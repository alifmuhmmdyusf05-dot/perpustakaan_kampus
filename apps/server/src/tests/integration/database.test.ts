import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPrismaClient, lockBookCopy, withTransaction, type Database } from '../../infrastructure/database/index.js';

const databaseUrl =
  process.env.TEST_DATABASE_URL ?? 'mysql://root:@127.0.0.1:3306/perpustakaan_kampus_test';

const db: Database = createPrismaClient(databaseUrl);
const runId = `t${Date.now()}`;

async function seedFixture() {
  const faculty = await db.faculty.create({
    data: { id: `fac_${runId}`, code: `F-${runId}`, name: 'Fakultas Uji' },
  });
  const program = await db.studyProgram.create({
    data: { id: `prog_${runId}`, facultyId: faculty.id, code: `P-${runId}`, name: 'Prodi Uji' },
  });
  const admin = await db.user.create({
    data: {
      id: `adm_${runId}`,
      fullName: 'Admin Uji',
      email: `admin-${runId}@kampus.ac.id`,
      passwordHash: 'x',
      role: 'ADMIN',
      accountStatus: 'ACTIVE',
    },
  });
  const student = await db.user.create({
    data: {
      id: `stu_${runId}`,
      fullName: 'Mahasiswa Uji',
      email: `student-${runId}@kampus.ac.id`,
      passwordHash: 'x',
      role: 'MAHASISWA',
      accountStatus: 'ACTIVE',
      facultyId: faculty.id,
      studyProgramId: program.id,
      cohortYear: 2024,
    },
  });
  const category = await db.category.create({
    data: { id: `cat_${runId}`, name: 'Kategori Uji', slug: `kategori-${runId}` },
  });
  const book = await db.book.create({
    data: {
      id: `book_${runId}`,
      title: 'Buku Uji',
      authors: ['Penulis Uji'],
      price: '150000.00',
      categories: { create: { categoryId: category.id } },
    },
  });
  const copy = await db.bookCopy.create({
    data: { id: `copy_${runId}`, bookId: book.id, inventoryCode: `INV-${runId}` },
  });
  return { faculty, program, admin, student, category, book, copy };
}

async function checkout(copyId: string, borrowerId: string, adminId: string, bookId: string, categoryId: string) {
  return withTransaction(db, async (tx) => {
    await lockBookCopy(tx, copyId);
    const copy = await tx.bookCopy.findUniqueOrThrow({ where: { id: copyId } });
    if (copy.status !== 'AVAILABLE') throw new Error('BOOK_COPY_UNAVAILABLE');
    const active = await tx.loan.findFirst({
      where: { bookCopyId: copyId, status: { in: ['BORROWED', 'OVERDUE'] } },
    });
    if (active) throw new Error('BOOK_COPY_UNAVAILABLE');
    const borrower = await tx.user.findUniqueOrThrow({ where: { id: borrowerId } });
    const book = await tx.book.findUniqueOrThrow({ where: { id: bookId } });
    const category = await tx.category.findUniqueOrThrow({ where: { id: categoryId } });
    const loan = await tx.loan.create({
      data: {
        id: `loan_${runId}_${Math.random().toString(36).slice(2, 8)}`,
        transactionCode: `TRX-${runId}-${Math.random().toString(36).slice(2, 8)}`,
        bookCopyId: copyId,
        bookIdSnapshot: book.id,
        bookTitleSnapshot: book.title,
        bookCategoryIdSnapshot: category.id,
        bookCategoryNameSnapshot: category.name,
        inventoryCodeSnapshot: copy.inventoryCode,
        bookPriceAtCheckout: book.price,
        borrowerId: borrower.id,
        borrowerNameSnapshot: borrower.fullName,
        borrowerRoleSnapshot: borrower.role,
        borrowedByAdminId: adminId,
        borrowedByAdminNameSnapshot: 'Admin Uji',
        borrowedAt: new Date(),
        borrowedLocalDate: new Date('2026-12-31'),
        dueDate: new Date('2027-01-14'),
      },
    });
    await tx.bookCopy.update({ where: { id: copyId }, data: { status: 'BORROWED' } });
    return loan;
  });
}

describe('database transactions', () => {
  let fixture: Awaited<ReturnType<typeof seedFixture>>;

  beforeAll(async () => {
    fixture = await seedFixture();
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it('allows only one concurrent checkout on the same copy', async () => {
    const results = await Promise.allSettled([
      checkout(fixture.copy.id, fixture.student.id, fixture.admin.id, fixture.book.id, fixture.category.id),
      checkout(fixture.copy.id, fixture.student.id, fixture.admin.id, fixture.book.id, fixture.category.id),
    ]);
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    const activeLoans = await db.loan.count({
      where: { bookCopyId: fixture.copy.id, status: { in: ['BORROWED', 'OVERDUE'] } },
    });
    expect(activeLoans).toBe(1);
  });

  it('keeps loan history stable after master data changes', async () => {
    const loan = await db.loan.findFirstOrThrow({ where: { bookCopyId: fixture.copy.id } });
    await db.book.update({ where: { id: fixture.book.id }, data: { title: 'Judul Baru', price: '999999.00' } });
    await db.category.update({ where: { id: fixture.category.id }, data: { name: 'Kategori Baru' } });
    await db.user.update({ where: { id: fixture.student.id }, data: { fullName: 'Nama Baru' } });
    const reloaded = await db.loan.findUniqueOrThrow({ where: { id: loan.id } });
    expect(reloaded.bookTitleSnapshot).toBe('Buku Uji');
    expect(reloaded.bookPriceAtCheckout.toString()).toBe('150000');
    expect(reloaded.bookCategoryNameSnapshot).toBe('Kategori Uji');
    expect(reloaded.borrowerNameSnapshot).toBe('Mahasiswa Uji');
  });
});
