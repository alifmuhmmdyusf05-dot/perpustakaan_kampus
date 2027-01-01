import type { SessionUser } from './types';

interface SessionState {
  accessToken: string | null;
  user: SessionUser | null;
}

type Listener = (state: SessionState) => void;

let state: SessionState = { accessToken: null, user: null };
const listeners = new Set<Listener>();

function emit(): void {
  for (const listener of listeners) listener(state);
}

export const sessionStore = {
  get(): SessionState {
    return state;
  },
  getAccessToken(): string | null {
    return state.accessToken;
  },
  getUser(): SessionUser | null {
    return state.user;
  },
  set(accessToken: string, user: SessionUser): void {
    state = { accessToken, user };
    emit();
  },
  clear(): void {
    state = { accessToken: null, user: null };
    emit();
  },
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
