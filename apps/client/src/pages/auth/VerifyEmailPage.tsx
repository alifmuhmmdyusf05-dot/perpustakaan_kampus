import { Link, useSearchParams } from 'react-router';
import { useEffect, useRef, useState } from 'react';
import { InlineAlert } from '@/components/feedback/States';
import { api } from '@/services/api';
import { errorMessage } from '@/services/http';

type State = 'idle' | 'loading' | 'success' | 'error';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [state, setState] = useState<State>(token ? 'loading' : 'idle');
  const [message, setMessage] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    setState('loading');
    api.auth
      .verifyEmail(token)
      .then(() => setState('success'))
      .catch((error) => {
        setMessage(errorMessage(error));
        setState('error');
      });
  }, [token]);

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-10">
      <h1 className="text-3xl font-semibold tracking-tight text-ink">Verifikasi email</h1>

      {state === 'idle' ? (
        <p className="mt-3 text-sm text-ink-secondary">
          Buka tautan verifikasi dari email kampus Anda untuk mengaktifkan akun.
        </p>
      ) : null}

      {state === 'loading' ? (
        <p className="mt-3 text-sm text-ink-secondary" role="status">
          Memverifikasi email…
        </p>
      ) : null}

      {state === 'success' ? (
        <div className="mt-4 flex flex-col gap-4">
          <InlineAlert tone="success" title="Email terverifikasi">
            Akun Anda sudah aktif. Silakan masuk.
          </InlineAlert>
          <Link to="/masuk" className="text-sm font-medium text-brand hover:text-brand-hover">
            Ke halaman masuk
          </Link>
        </div>
      ) : null}

      {state === 'error' ? (
        <div className="mt-4 flex flex-col gap-4">
          <InlineAlert tone="danger" title="Verifikasi gagal">
            {message ?? 'Tautan verifikasi tidak valid atau sudah kedaluwarsa.'}
          </InlineAlert>
          <p className="text-sm text-ink-secondary">
            Tautan hanya dapat dipakai sekali. Hubungi pengelola perpustakaan bila Anda membutuhkan bantuan.
          </p>
          <Link to="/masuk" className="text-sm font-medium text-brand hover:text-brand-hover">
            Ke halaman masuk
          </Link>
        </div>
      ) : null}
    </div>
  );
}
