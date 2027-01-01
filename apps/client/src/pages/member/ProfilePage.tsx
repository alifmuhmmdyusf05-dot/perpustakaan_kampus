import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { ErrorState, Skeleton } from '@/components/feedback/States';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { useProfile, useUpdatePhone } from '@/features/profile/hooks';
import { formatDateTime } from '@/lib/date';
import { ACCOUNT_STATUS_LABELS, ROLE_LABELS } from '@/lib/labels';
import { errorMessage, fieldErrors } from '@/services/http';

const schema = z.object({
  phone: z.string().trim().max(24, 'Nomor HP maksimal 24 karakter.').optional(),
});

type FormValues = z.infer<typeof schema>;

export function ProfilePage() {
  const profile = useProfile();
  const updatePhone = useUpdatePhone();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    values: { phone: profile.data?.phone ?? '' },
  });

  async function onSubmit(values: FormValues) {
    try {
      const updated = await updatePhone.mutateAsync(values.phone ? values.phone : null);
      reset({ phone: updated.phone ?? '' });
      toast.success('Nomor HP diperbarui.');
    } catch (error) {
      const mapped = fieldErrors(error);
      if (mapped.phone) setError('phone', { message: mapped.phone });
      else toast.error(errorMessage(error));
    }
  }

  if (profile.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (profile.isError) {
    return <ErrorState message={errorMessage(profile.error)} onRetry={() => void profile.refetch()} />;
  }

  const data = profile.data;
  if (!data) return null;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-ink">Profil</h1>
        <p className="mt-1 text-sm text-ink-secondary">Data akun perpustakaan Anda.</p>
      </div>

      <section className="rounded-[var(--radius-card)] border border-line bg-panel p-6">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold text-ink">{data.fullName}</h2>
          <Badge tone="brand">{ROLE_LABELS[data.role]}</Badge>
          <Badge tone={data.accountStatus === 'ACTIVE' ? 'success' : 'warning'}>
            {ACCOUNT_STATUS_LABELS[data.accountStatus]}
          </Badge>
        </div>

        <dl className="mt-5 grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-ink-secondary">Email</dt>
            <dd className="mt-0.5 text-ink">{data.email}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Fakultas</dt>
            <dd className="mt-0.5 text-ink">{data.faculty?.name ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Program studi</dt>
            <dd className="mt-0.5 text-ink">{data.studyProgram?.name ?? '—'}</dd>
          </div>
          {data.role === 'MAHASISWA' ? (
            <>
              <div>
                <dt className="text-ink-secondary">Angkatan</dt>
                <dd className="tabular mt-0.5 text-ink">{data.cohortYear ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-ink-secondary">NIM</dt>
                <dd className="mono mt-0.5 text-ink">{data.studentNumber ?? '—'}</dd>
              </div>
            </>
          ) : null}
          {data.role === 'DOSEN' ? (
            <div>
              <dt className="text-ink-secondary">NIDN/NIP</dt>
              <dd className="mono mt-0.5 text-ink">{data.employeeNumber ?? '—'}</dd>
            </div>
          ) : null}
          <div>
            <dt className="text-ink-secondary">Email terverifikasi</dt>
            <dd className="mt-0.5 text-ink">{formatDateTime(data.emailVerifiedAt)}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Terakhir masuk</dt>
            <dd className="mt-0.5 text-ink">{formatDateTime(data.lastLoginAt)}</dd>
          </div>
        </dl>
      </section>

      <section className="rounded-[var(--radius-card)] border border-line bg-panel p-6">
        <h2 className="text-lg font-semibold text-ink">Nomor HP</h2>
        <p className="mt-1 text-sm text-ink-secondary">
          Hanya nomor HP yang dapat diubah. Data identitas akademik dikelola oleh pengelola perpustakaan.
        </p>
        <form onSubmit={handleSubmit(onSubmit)} className="mt-4 flex max-w-md flex-col gap-4" noValidate>
          <Input
            label="Nomor HP"
            type="tel"
            hint="Contoh: 0812-3456-7890"
            error={errors.phone?.message}
            {...register('phone')}
          />
          <div>
            <Button type="submit" loading={isSubmitting}>
              {isSubmitting ? 'Menyimpan…' : 'Simpan nomor HP'}
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
