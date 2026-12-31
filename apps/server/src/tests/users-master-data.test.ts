import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { signAccessToken } from '../common/security/access-token.js';
import type { AuthUserLookup } from '../middleware/auth.js';
import type { ProfileRecord } from '../modules/users/users.repository.js';
import { createUsersService } from '../modules/users/users.service.js';
import { createMasterDataService } from '../modules/master-data/master-data.service.js';
import { createFakeProfileStore } from './fake-profile-store.js';
import { createFakeMasterDataStore } from './fake-master-data-store.js';
import { testConfig } from './setup.js';

const tokenConfig = { secret: testConfig.auth.accessTokenSecret, ttlSeconds: 900 };

const student: ProfileRecord = {
  id: 'usr_mhs',
  fullName: 'Nama Mahasiswa',
  email: 'nama@kampus.ac.id',
  phone: '+6281234567890',
  role: 'MAHASISWA',
  accountStatus: 'ACTIVE',
  cohortYear: 2024,
  studentNumber: '20240001',
  employeeNumber: 'BUKAN-MILIK-MHS',
  emailVerifiedAt: new Date('2026-01-01T00:00:00.000Z'),
  lastLoginAt: new Date('2026-01-02T00:00:00.000Z'),
  faculty: { id: 'fac_01', code: 'FT', name: 'Fakultas Teknik' },
  studyProgram: { id: 'prodi_01', code: 'TI', name: 'Teknik Informatika', degreeLevel: 'S1' },
};

const dosen: ProfileRecord = {
  ...student,
  id: 'usr_dosen',
  fullName: 'Nama Dosen',
  email: 'dosen@kampus.ac.id',
  role: 'DOSEN',
  cohortYear: null,
  studentNumber: null,
  employeeNumber: '1987654321',
};

const admin: ProfileRecord = { ...student, id: 'usr_admin', role: 'ADMIN', fullName: 'Admin' };

function buildApp() {
  const profiles = createFakeProfileStore([student, dosen, admin]);
  const master = createFakeMasterDataStore();
  const users: AuthUserLookup = {
    async findAuthUserById(id) {
      const profile = profiles.profiles.get(id);
      if (!profile) return null;
      return { id: profile.id, role: profile.role, accountStatus: profile.accountStatus };
    },
  };
  const app = createApp({
    config: testConfig,
    authUsers: users,
    usersService: createUsersService({ store: profiles }),
    masterDataService: createMasterDataService({ store: master }),
  });
  return { app, profiles, master };
}


describe('GET /me', () => {
  it('returns own profile with safe fields only', async () => {
    const { app } = buildApp();
    const res = await request(app).get('/api/v1/me').set(await bearer(student));
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      id: 'usr_mhs',
      fullName: 'Nama Mahasiswa',
      email: 'nama@kampus.ac.id',
      phone: '+6281234567890',
      role: 'MAHASISWA',
      accountStatus: 'ACTIVE',
      cohortYear: 2024,
      studentNumber: '20240001',
      employeeNumber: null,
      faculty: { id: 'fac_01', code: 'FT', name: 'Fakultas Teknik' },
      studyProgram: { id: 'prodi_01', code: 'TI', name: 'Teknik Informatika' },
    });
    const body = JSON.stringify(res.body);
    expect(body).not.toContain('passwordHash');
    expect(body).not.toContain('refreshToken');
    expect(body).not.toContain('session');
  });

  it('hides student-only fields for dosen/admin and exposes employeeNumber for dosen', async () => {
    const { app } = buildApp();
    const d = await request(app).get('/api/v1/me').set(await bearer(dosen));
    expect(d.body.data.employeeNumber).toBe('1987654321');
    expect(d.body.data.studentNumber).toBeNull();
    expect(d.body.data.cohortYear).toBeNull();
    const a = await request(app).get('/api/v1/me').set(await bearer(admin));
    expect(a.body.data.employeeNumber).toBeNull();
    expect(a.body.data.studentNumber).toBeNull();
  });

  it('ignores userId query and always returns token owner', async () => {
    const { app } = buildApp();
    const res = await request(app).get('/api/v1/me?userId=usr_dosen').set(await bearer(student));
    expect(res.body.data.id).toBe('usr_mhs');
  });

  it('rejects unauthenticated and non-active accounts', async () => {
    const { app, profiles } = buildApp();
    expect((await request(app).get('/api/v1/me')).status).toBe(401);
    profiles.profiles.set('usr_pending', {
      ...student,
      id: 'usr_pending',
      accountStatus: 'PENDING',
    });
    const res = await request(app)
      .get('/api/v1/me')
      .set(await bearer(profiles.profiles.get('usr_pending')!));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ACCOUNT_NOT_ACTIVE');
  });
});

const bearer = async (profile: ProfileRecord) => ({
  Authorization: `Bearer ${await signAccessToken(tokenConfig, {
    sub: profile.id,
    role: profile.role,
    accountStatus: profile.accountStatus,
  })}`,
});

describe('PATCH /me', () => {
  it('updates allowlisted phone field and normalizes it', async () => {
    const { app, profiles } = buildApp();
    const res = await request(app)
      .patch('/api/v1/me')
      .set(await bearer(student))
      .send({ phone: '0812-9999-8888' });
    expect(res.status).toBe(200);
    expect(res.body.data.phone).toBe('+6281299998888');
    expect(profiles.profiles.get('usr_mhs')?.phone).toBe('+6281299998888');
  });

  it('allows clearing phone with null', async () => {
    const { app } = buildApp();
    const res = await request(app)
      .patch('/api/v1/me')
      .set(await bearer(student))
      .send({ phone: null });
    expect(res.status).toBe(200);
    expect(res.body.data.phone).toBeNull();
  });

  it('rejects non-allowlisted fields', async () => {
    const { app, profiles } = buildApp();
    const attempts = [
      { role: 'ADMIN' },
      { accountStatus: 'SUSPENDED' },
      { facultyId: 'fac_02' },
      { studyProgramId: 'prodi_03' },
      { cohortYear: 2020 },
      { email: 'other@kampus.ac.id' },
      { fullName: 'Nama Lain' },
      { password: 'Password-Baru-Kuat-2026!' },
      { userId: 'usr_dosen' },
    ];
    for (const body of attempts) {
      const res = await request(app).patch('/api/v1/me').set(await bearer(student)).send(body);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
    expect(profiles.profiles.get('usr_mhs')).toMatchObject({
      role: 'MAHASISWA',
      accountStatus: 'ACTIVE',
      cohortYear: 2024,
    });
  });

  it('rejects invalid phone format and unauthenticated update', async () => {
    const { app } = buildApp();
    const bad = await request(app)
      .patch('/api/v1/me')
      .set(await bearer(student))
      .send({ phone: 'abc' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details[0].field).toBe('phone');
    const anon = await request(app).patch('/api/v1/me').send({ phone: '+6281234567890' });
    expect(anon.status).toBe(401);
  });
});


describe('GET /public/faculties', () => {
  it('returns active faculties sorted by name asc', async () => {
    const { app, master } = buildApp();
    master.inactiveFaculties.add('fac_02');
    const res = await request(app).get('/api/v1/public/faculties');
    expect(res.status).toBe(200);
    expect(res.body.data.map((f: { id: string }) => f.id)).toEqual(['fac_03', 'fac_01']);
  });
});

describe('GET /public/study-programs', () => {
  it('requires facultyId query', async () => {
    const { app } = buildApp();
    const res = await request(app).get('/api/v1/public/study-programs');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns active programs of the given faculty only', async () => {
    const { app, master } = buildApp();
    master.inactivePrograms.add('prodi_02');
    const res = await request(app).get('/api/v1/public/study-programs?facultyId=fac_01');
    expect(res.status).toBe(200);
    expect(res.body.data.map((p: { id: string }) => p.id)).toEqual(['prodi_01']);
  });

  it('returns 404 for unknown or inactive faculty', async () => {
    const { app, master } = buildApp();
    const unknown = await request(app).get('/api/v1/public/study-programs?facultyId=fac_999');
    expect(unknown.status).toBe(404);
    master.inactiveFaculties.add('fac_01');
    const inactive = await request(app).get('/api/v1/public/study-programs?facultyId=fac_01');
    expect(inactive.status).toBe(404);
    expect(inactive.body.error.code).toBe('NOT_FOUND');
  });
});

