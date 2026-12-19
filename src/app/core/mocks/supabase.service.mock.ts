import type { AuthChangeEvent, Session } from '@supabase/supabase-js';

import type { SupabaseService } from '@core/services/supabase.service';

type AuthStateCallback = (event: AuthChangeEvent, session: Session | null) => void;

/** The auth calls a spec asserts on, plus the emitter of state changes. */
export interface SupabaseServiceMockState {
  signUp: ReturnType<typeof vi.fn>;
  signInWithPassword: ReturnType<typeof vi.fn>;
  signOut: ReturnType<typeof vi.fn>;
  resetPasswordForEmail: ReturnType<typeof vi.fn>;
  emit: (event: AuthChangeEvent, session: Session | null) => void;
}

/** Double of `SupabaseService` and the state that drives it. */
export interface SupabaseServiceMock {
  service: SupabaseService;
  state: SupabaseServiceMockState;
}

/**
 * Builds a double of `SupabaseService` for specs — a spec never joins a real
 * Supabase project. The real client emits `INITIAL_SESSION` on its own as soon
 * as it subscribes; here the spec drives the emissions through `state.emit`,
 * so it can observe the state *before* the session is restored.
 *
 * @returns The double, to provide for `SupabaseService`, and its state.
 */
export function createSupabaseServiceMock(): SupabaseServiceMock {
  let callback: AuthStateCallback | null = null;

  const state: SupabaseServiceMockState = {
    signUp: vi.fn(),
    signInWithPassword: vi.fn(),
    signOut: vi.fn(),
    resetPasswordForEmail: vi.fn(),
    emit: (event, session) => callback?.(event, session),
  };

  const auth = {
    signUp: state.signUp,
    signInWithPassword: state.signInWithPassword,
    signOut: state.signOut,
    resetPasswordForEmail: state.resetPasswordForEmail,
    onAuthStateChange: (next: AuthStateCallback) => {
      callback = next;

      return { data: { subscription: { unsubscribe: () => undefined } } };
    },
  };

  return { service: { auth } as unknown as SupabaseService, state };
}

/**
 * Minimal session: the service only ever reads `user` off it.
 *
 * @param userId Identifier to expose as the signed-in user.
 * @returns A session shaped just enough for the service.
 */
export function sessionFor(userId: string): Session {
  return { user: { id: userId } } as unknown as Session;
}
