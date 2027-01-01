import { Link, useNavigate, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/app/AuthProvider';
import { homeForRole, safeRedirect } from '@/app/guards';
import { InlineAlert } from '@/components/feedback/States';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { ApiError, errorMessage } from '@/services/http';

const schema = z.object({
  email: z.string().trim().min(1, 'Email wajib diisi.').email('Format email tidak valid.'),
  password: z.string().min(1, 'Password wajib diisi.'),
});

type FormValues = z.infer<typeof schema>;

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = safeRedirect(searchParams.get('redirect'));
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } });

  async function onSubmit(values: FormValues) {
    setFormError(null);
    try {
      const user = await login(values.email, values.password);
      toast.success('Berhasil masuk.');
      navigate(redirect ?? homeForRole(user.role), { replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.code === 'ACCOUNT_NOT_ACTIVE') {
        setFormError('Akun Anda belum aktif. Selesaikan verifikasi email atau hubungi pengelola perpustakaan.');
      } else {
        setFormError(errorMessage(error));
      }
    }
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-10">
      <h1 className="text-3xl font-semibold tracking-tight text-ink">Masuk</h1>
      <p className="mt-2 text-sm text-ink-secondary">
        Gunakan email kampus dan password akun perpustakaan Anda.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 flex flex-col gap-4" noValidate>
        {formError ? <InlineAlert tone="danger">{formError}</InlineAlert> : null}

        <Input
          label="Email"
          type="email"
          autoComplete="email"
          required
          error={errors.email?.message}
          {...register('email')}
        />

        <div className="relative">
          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            required
            error={errors.password?.message}
            className="pr-11"
            {...register('password')}
          />
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            className="absolute right-2 top-8 rounded-[var(--radius-control)] p-1.5 text-ink-secondary hover:bg-hover"
            aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
          >
            {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>

        <div className="flex justify-end">
          <Link to="/lupa-password" className="text-sm font-medium text-brand hover:text-brand-hover">
            Lupa password?
          </Link>
        </div>

        <Button type="submit" size="lg" loading={isSubmitting}>
          {isSubmitting ? 'Memproses…' : 'Masuk'}
        </Button>
      </form>

      <p className="mt-6 text-sm text-ink-secondary">
        Belum punya akun?{' '}
        <Link to="/daftar" className="font-medium text-brand hover:text-brand-hover">
          Daftar sebagai mahasiswa atau dosen
        </Link>
      </p>
    </div>
  );
}
