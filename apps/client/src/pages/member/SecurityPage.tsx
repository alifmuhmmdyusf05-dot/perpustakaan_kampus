import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { InlineAlert } from '@/components/feedback/States';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { useChangePassword } from '@/features/profile/hooks';
import { ApiError, errorMessage, fieldErrors } from '@/services/http';

const schema = z
  .object({
    currentPassword: z.string().min(1, 'Password saat ini wajib diisi.'),
    newPassword: z.string().min(12, 'Password baru minimal 12 karakter.').max(200),
    confirmPassword: z.string().min(1, 'Konfirmasi password wajib diisi.'),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Konfirmasi password tidak sama.',
  });

type FormValues = z.infer<typeof schema>;

export function SecurityPage() {
  const changePassword = useChangePassword();
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  async function onSubmit(values: FormValues) {
    setFormError(null);
    try {
      await changePassword.mutateAsync({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      reset();
      toast.success('Password berhasil diubah. Sesi lain telah dicabut.');
    } catch (error) {
      const mapped = fieldErrors(error);
      if (mapped.currentPassword) setError('currentPassword', { message: mapped.currentPassword });
      if (mapped.newPassword) setError('newPassword', { message: mapped.newPassword });
      if (error instanceof ApiError && error.code === 'VALIDATION_ERROR' && Object.keys(mapped).length === 0) {
        setFormError(error.message);
      } else if (Object.keys(mapped).length === 0) {
        setFormError(errorMessage(error));
      }
    }
  }

  return (
    <div className="flex max-w-xl flex-col gap-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-ink">Keamanan</h1>
        <p className="mt-1 text-sm text-ink-secondary">Ganti password akun Anda.</p>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-line bg-panel p-6"
        noValidate
      >
        {formError ? <InlineAlert tone="danger">{formError}</InlineAlert> : null}

        <div className="relative">
          <Input
            label="Password saat ini"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            required
            error={errors.currentPassword?.message}
            className="pr-11"
            {...register('currentPassword')}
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
          label="Password baru"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          required
          hint="Minimal 12 karakter."
          error={errors.newPassword?.message}
          {...register('newPassword')}
        />

        <Input
          label="Konfirmasi password baru"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          required
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />

        <div>
          <Button type="submit" loading={isSubmitting}>
            {isSubmitting ? 'Menyimpan…' : 'Ganti password'}
          </Button>
        </div>
      </form>
    </div>
  );
}
