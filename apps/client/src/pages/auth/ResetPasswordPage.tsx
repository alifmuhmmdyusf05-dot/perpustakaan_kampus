import { Link, useNavigate, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { InlineAlert } from '@/components/feedback/States';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { api } from '@/services/api';
import { errorMessage } from '@/services/http';

const schema = z
  .object({
    newPassword: z.string().min(12, 'Password minimal 12 karakter.').max(200),
    confirmPassword: z.string().min(1, 'Konfirmasi password wajib diisi.'),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Konfirmasi password tidak sama.',
  });

type FormValues = z.infer<typeof schema>;

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  });

  async function onSubmit(values: FormValues) {
    if (!token) return;
    setFormError(null);
    try {
      await api.auth.resetPassword(token, values.newPassword);
      toast.success('Password berhasil direset. Silakan masuk.');
      navigate('/masuk', { replace: true });
    } catch (error) {
      setFormError(errorMessage(error));
    }
  }

  if (!token) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-10">
        <h1 className="text-3xl font-semibold tracking-tight text-ink">Reset password</h1>
        <div className="mt-4">
          <InlineAlert tone="danger" title="Tautan tidak valid">
            Tautan reset tidak lengkap. Minta tautan baru melalui halaman lupa password.
          </InlineAlert>
        </div>
        <Link to="/lupa-password" className="mt-4 text-sm font-medium text-brand hover:text-brand-hover">
          Minta tautan reset
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-10">
      <h1 className="text-3xl font-semibold tracking-tight text-ink">Password baru</h1>
      <p className="mt-2 text-sm text-ink-secondary">Masukkan password baru untuk akun Anda.</p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 flex flex-col gap-4" noValidate>
        {formError ? <InlineAlert tone="danger">{formError}</InlineAlert> : null}

        <div className="relative">
          <Input
            label="Password baru"
            type={showPassword ? 'text' : 'password'}
            required
            hint="Minimal 12 karakter."
            error={errors.newPassword?.message}
            className="pr-11"
            {...register('newPassword')}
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

        <Input
          label="Konfirmasi password"
          type={showPassword ? 'text' : 'password'}
          required
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />

        <Button type="submit" size="lg" loading={isSubmitting}>
          {isSubmitting ? 'Menyimpan…' : 'Simpan password'}
        </Button>
      </form>

      <Link to="/lupa-password" className="mt-6 text-sm font-medium text-brand hover:text-brand-hover">
        Minta tautan reset baru
      </Link>
    </div>
  );
}
