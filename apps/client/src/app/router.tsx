import { createBrowserRouter, RouterProvider, type RouteObject } from 'react-router';
import { AdminShell } from '@/components/layout/AdminShell';
import { MemberShell } from '@/components/layout/MemberShell';
import { PublicShell } from '@/components/layout/PublicShell';
import {
  ForbiddenPage,
  NotFoundPage,
  PublicOnly,
  RequireAdmin,
  RequireMember,
} from './guards';
import { HomePage } from '@/pages/public/HomePage';
import { CatalogPage } from '@/pages/public/CatalogPage';
import { BookDetailPage } from '@/pages/public/BookDetailPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { VerifyEmailPage } from '@/pages/auth/VerifyEmailPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { ProfilePage } from '@/pages/member/ProfilePage';
import { SecurityPage } from '@/pages/member/SecurityPage';
import { MemberLoansPage } from '@/pages/member/MemberLoansPage';
import { MemberLoanDetailPage } from '@/pages/member/MemberLoanDetailPage';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { AdminMembersPage } from '@/pages/admin/AdminMembersPage';
import { AdminMemberDetailPage } from '@/pages/admin/AdminMemberDetailPage';
import { AdminBooksPage } from '@/pages/admin/AdminBooksPage';
import { AdminBookCreatePage } from '@/pages/admin/AdminBookCreatePage';
import { AdminBookDetailPage } from '@/pages/admin/AdminBookDetailPage';
import { AdminCategoriesPage } from '@/pages/admin/AdminCategoriesPage';
import { AdminTransactionsTodayPage } from '@/pages/admin/AdminTransactionsTodayPage';
import { AdminCheckoutPage } from '@/pages/admin/AdminCheckoutPage';
import { AdminLoanHistoryPage } from '@/pages/admin/AdminLoanHistoryPage';
import { AdminLoanDetailPage } from '@/pages/admin/AdminLoanDetailPage';

export const routes: RouteObject[] = [
  {
    element: <PublicShell />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/katalog', element: <CatalogPage /> },
      { path: '/buku/:bookId', element: <BookDetailPage /> },
      {
        element: <PublicOnly />,
        children: [
          { path: '/masuk', element: <LoginPage /> },
          { path: '/daftar', element: <RegisterPage /> },
          { path: '/lupa-password', element: <ForgotPasswordPage /> },
          { path: '/reset-password', element: <ResetPasswordPage /> },
        ],
      },
      { path: '/verifikasi-email', element: <VerifyEmailPage /> },
      { path: '/403', element: <ForbiddenPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    element: <RequireMember />,
    children: [
      {
        element: <MemberShell />,
        children: [
          { path: '/akun/profil', element: <ProfilePage /> },
          { path: '/akun/keamanan', element: <SecurityPage /> },
          { path: '/akun/pinjaman', element: <MemberLoansPage /> },
          { path: '/akun/pinjaman/:loanId', element: <MemberLoanDetailPage /> },
        ],
      },
    ],
  },
  {
    element: <RequireAdmin />,
    children: [
      {
        element: <AdminShell />,
        children: [
          { path: '/admin', element: <AdminDashboardPage /> },
          { path: '/admin/anggota', element: <AdminMembersPage /> },
          { path: '/admin/anggota/:userId', element: <AdminMemberDetailPage /> },
          { path: '/admin/buku', element: <AdminBooksPage /> },
          { path: '/admin/buku/tambah', element: <AdminBookCreatePage /> },
          { path: '/admin/buku/:bookId', element: <AdminBookDetailPage /> },
          { path: '/admin/kategori', element: <AdminCategoriesPage /> },
          { path: '/admin/transaksi', element: <AdminTransactionsTodayPage /> },
          { path: '/admin/transaksi/checkout', element: <AdminCheckoutPage /> },
          { path: '/admin/transaksi/riwayat', element: <AdminLoanHistoryPage /> },
          { path: '/admin/transaksi/:loanId', element: <AdminLoanDetailPage /> },
        ],
      },
    ],
  },
];

export const router = createBrowserRouter(routes);

export function AppRouter() {
  return <RouterProvider router={router} />;
}
