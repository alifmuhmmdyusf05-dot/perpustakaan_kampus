import { Link } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useState } from 'react';
import { InlineAlert } from '@/components/feedback/States';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { api } from '@/services/api';
import { errorMessage } from '@/services/http';

const schema = z.object({
  email: z.string().trim().min(1, 'Email wajib diisi.').email('Format email tidak valid.'),
});

type FormValues = z.infer<typeof schema>;

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { email: '' } });

  async function onSubmit(values: FormValues) {
    setFormError(null);
    try {
      await api.auth.forgotPassword(values.email);
      setSent(true);
    } catch (error) {
      setFormError(errorMessage(error));
    }
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-10">
      <h1 className="text-3xl font-semibold tracking-tight text-ink">Lupa password</h1>
      <p className="mt-2 text-sm text-ink-secondary">
        Masukkan email akun Anda. Kami akan mengirim instruksi reset bila email terdaftar.
      </p>

      {sent ? (
        <div className="mt-6 flex flex-col gap-4">
          <InlineAlert tone="info" title="Permintaan diproses">
            Jika email terdaftar, instruksi reset akan dikirim.
          </InlineAlert>
          <Link to="/masuk" className="text-sm font-medium text-brand hover:text-brand-hover">
            Kembali ke halaman masuk
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 flex flex-col gap-4" noValidate>
          {formError ? <InlineAlert tone="danger">{formError}</InlineAlert> : null}
          <Input label="Email" type="email" required error={errors.email?.message} {...register('email')} />
          <Button type="submit" size="lg" loading={isSubmitting}>
            {isSubmitting ? 'Mengirim…' : 'Kirim instruksi reset'}
          </Button>
        </form>
      )}
    </div>
  );
}
