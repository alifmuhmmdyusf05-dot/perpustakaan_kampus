import type { ProfileRecord, ProfileStore, ProfileUpdate } from '../modules/users/users.repository.js';

export interface FakeProfileStore extends ProfileStore {
  profiles: Map<string, ProfileRecord>;
}

export function createFakeProfileStore(initial: ProfileRecord[] = []): FakeProfileStore {
  const profiles = new Map(initial.map((p) => [p.id, p]));
  return {
    profiles,
    async findProfileById(id) {
      return profiles.get(id) ?? null;
    },
    async updateProfile(id, data: ProfileUpdate) {
      const current = profiles.get(id);
      if (!current) throw new Error('PROFILE_NOT_FOUND');
      const next = { ...current, ...data };
      profiles.set(id, next);
      return next;
    },
  };
}
