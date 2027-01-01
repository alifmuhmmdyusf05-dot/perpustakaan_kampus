import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from '@/app/router';
import { AuthProvider } from '@/app/AuthProvider';
import { sessionStore } from '@/services/session';

function renderAt(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe('route smoke', () => {
  it('renders unknown route as 404', async () => {
    renderAt('/tidak-ada');
    expect(await screen.findByText('Halaman tidak ditemukan')).toBeInTheDocument();
  });

  it('redirects guest from member route to login', async () => {
    renderAt('/akun/profil');
    expect(await screen.findByRole('heading', { name: 'Masuk' })).toBeInTheDocument();
  });

  it('redirects guest from admin route to login', async () => {
    renderAt('/admin');
    expect(await screen.findByRole('heading', { name: 'Masuk' })).toBeInTheDocument();
  });

  it('shows forbidden page for non-admin member', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            data: {
              accessToken: 'token',
              expiresIn: 900,
              tokenType: 'Bearer',
              user: {
                id: 'usr_1',
                fullName: 'Mahasiswa',
                email: 'mhs@kampus.ac.id',
                role: 'MAHASISWA',
                accountStatus: 'ACTIVE',
              },
            },
            meta: { requestId: 'req_1' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );
    renderAt('/admin');
    expect(await screen.findByText('Akses ditolak')).toBeInTheDocument();
    vi.unstubAllGlobals();
    sessionStore.clear();
  });

  it('renders public login page', async () => {
    renderAt('/masuk');
    expect(await screen.findByRole('heading', { name: 'Masuk' })).toBeInTheDocument();
  });
});
