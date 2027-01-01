import { Link } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { InlineAlert } from '@/components/feedback/States';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Field';
import { useFaculties, useStudyPrograms } from '@/features/auth/hooks';
import { api } from '@/services/api';
import { ApiError, errorMessage, fieldErrors } from '@/services/http';

const schema = z
  .object({
    fullName: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.').max(160),
    email: z.string().trim().min(1, 'Email wajib diisi.').email('Format email tidak valid.'),
    password: z.string().min(12, 'Password minimal 12 karakter.').max(200),
    phone: z.string().trim().optional(),
    role: z.enum(['MAHASISWA', 'DOSEN']),
    facultyId: z.string().min(1, 'Fakultas wajib dipilih.'),
    studyProgramId: z.string().min(1, 'Program studi wajib dipilih.'),
    cohortYear: z.string().optional(),
    studentNumber: z.string().trim().optional(),
    employeeNumber: z.string().trim().optional(),
  })
  .superRefine((values, ctx) => {
    if (values.role === 'MAHASISWA') {
      if (!values.cohortYear || !/^\d{4}$/.test(values.cohortYear)) {
        ctx.addIssue({ code: 'custom', path: ['cohortYear'], message: 'Angkatan wajib diisi (4 digit).' });
      }
      if (!values.studentNumber) {
        ctx.addIssue({ code: 'custom', path: ['studentNumber'], message: 'NIM wajib diisi untuk mahasiswa.' });
      }
    }
  });

type FormValues = z.infer<typeof schema>;

export function RegisterPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [registered, setRegistered] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      phone: '',
      role: 'MAHASISWA',
      facultyId: '',
      studyProgramId: '',
      cohortYear: '',
      studentNumber: '',
      employeeNumber: '',
    },
  });

  const role = watch('role');
  const facultyId = watch('facultyId');
  const faculties = useFaculties();
  const studyPrograms = useStudyPrograms(facultyId || undefined);

  async function onSubmit(values: FormValues) {
    setFormError(null);
    try {
      await api.auth.register({
        fullName: values.fullName,
        email: values.email,
        password: values.password,
        ...(values.phone ? { phone: values.phone } : {}),
        role: values.role,
        facultyId: values.facultyId,
        studyProgramId: values.studyProgramId,
        ...(values.role === 'MAHASISWA'
          ? { cohortYear: Number(values.cohortYear), studentNumber: values.studentNumber }
          : { employeeNumber: values.employeeNumber || null }),
      });
      setRegistered(true);
    } catch (error) {
      const mapped = fieldErrors(error);
      for (const [field, message] of Object.entries(mapped)) {
        if (field in values) setError(field as keyof FormValues, { message });
      }
      if (error instanceof ApiError && error.code === 'CONFLICT') {
        setFormError(error.message);
      } else if (Object.keys(mapped).length === 0) {
        setFormError(errorMessage(error));
      }
    }
  }

  if (registered) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-10">
        <h1 className="text-3xl font-semibold tracking-tight text-ink">Periksa email Anda</h1>
        <p className="mt-3 text-sm text-ink-secondary">
          Akun Anda berstatus <strong>menunggu verifikasi</strong>. Buka tautan verifikasi yang dikirim ke email
          kampus untuk mengaktifkan akun, lalu masuk.
        </p>
        <Link to="/masuk" className="mt-6 text-sm font-medium text-brand hover:text-brand-hover">
          Ke halaman masuk
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-3xl font-semibold tracking-tight text-ink">Daftar akun</h1>
      <p className="mt-2 text-sm text-ink-secondary">
        Registrasi tersedia untuk mahasiswa dan dosen. Akun aktif setelah verifikasi email kampus.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 flex flex-col gap-6" noValidate>
        {formError ? <InlineAlert tone="danger">{formError}</InlineAlert> : null}

        <fieldset className="flex flex-col gap-4">
          <legend className="mb-1 text-base font-semibold text-ink">Data akun</legend>
          <Input label="Nama lengkap" required error={errors.fullName?.message} {...register('fullName')} />
          <Input label="Email kampus" type="email" required error={errors.email?.message} {...register('email')} />
          <div className="relative">
            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              required
              hint="Minimal 12 karakter."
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
          <Input label="Nomor HP" type="tel" hint="Opsional. Contoh: 0812-3456-7890" error={errors.phone?.message} {...register('phone')} />
        </fieldset>

        <fieldset className="flex flex-col gap-4">
          <legend className="mb-1 text-base font-semibold text-ink">Data akademik</legend>
          <Select
            label="Peran"
            required
            value={role}
            onChange={(event) => {
              setValue('role', event.target.value as 'MAHASISWA' | 'DOSEN');
            }}
            options={[
              { value: 'MAHASISWA', label: 'Mahasiswa' },
              { value: 'DOSEN', label: 'Dosen' },
            ]}
          />
          <Select
            label="Fakultas"
            required
            error={errors.facultyId?.message}
            placeholder="Pilih fakultas"
            options={(faculties.data ?? []).map((faculty) => ({ value: faculty.id, label: faculty.name }))}
            {...register('facultyId', {
              onChange: () => setValue('studyProgramId', ''),
            })}
          />
          <Select
            label="Program studi"
            required
            error={errors.studyProgramId?.message}
            placeholder={facultyId ? 'Pilih program studi' : 'Pilih fakultas terlebih dahulu'}
            disabled={!facultyId || studyPrograms.isLoading}
            options={(studyPrograms.data ?? []).map((program) => ({ value: program.id, label: program.name }))}
            {...register('studyProgramId')}
          />

          {role === 'MAHASISWA' ? (
            <>
              <Input label="Angkatan" inputMode="numeric" required error={errors.cohortYear?.message} {...register('cohortYear')} />
              <Input label="NIM" required error={errors.studentNumber?.message} {...register('studentNumber')} />
            </>
          ) : (
            <Input label="NIDN/NIP" hint="Opsional." error={errors.employeeNumber?.message} {...register('employeeNumber')} />
          )}
        </fieldset>

        <Button type="submit" size="lg" loading={isSubmitting}>
          {isSubmitting ? 'Mendaftar…' : 'Daftar'}
        </Button>
      </form>

      <p className="mt-6 text-sm text-ink-secondary">
        Sudah punya akun?{' '}
        <Link to="/masuk" className="font-medium text-brand hover:text-brand-hover">
          Masuk
        </Link>
      </p>
    </div>
  );
}
