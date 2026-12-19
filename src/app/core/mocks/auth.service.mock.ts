import { computed, signal } from '@angular/core';
import type { User } from '@supabase/supabase-js';

import type { AuthService } from '@core/services/auth.service';

/** What a spec can read back from, or force on, the double. */
export interface AuthServiceMockState {
  signOutCalls: number;
  signOutRejects: boolean;
}

/** Double of `AuthService` and the state that drives it. */
export interface AuthServiceMock {
  service: AuthService;
  state: AuthServiceMockState;
}

/**
 * Builds a double of `AuthService` for component specs — a spec never joins a
 * real Supabase project. Only the members the screens read are implemented,
 * hence the cast; a spec needing more should add it here.
 *
 * @param email Address of the signed-in user, `null` for no session at all.
 * @param id Identifier of that user, which the domain services stamp rows with.
 * @returns The double, to provide for `AuthService`, and its state.
 */
export function createAuthServiceMock(
  email: string | null = 'julien.marchand@example.com',
  id = 'user-1',
): AuthServiceMock {
  const state: AuthServiceMockState = { signOutCalls: 0, signOutRejects: false };
  const user = signal<User | null>(email === null ? null : ({ id, email } as User));

  const service = {
    user: user.asReadonly(),
    isAuthenticated: computed(() => user() !== null),
    whenRestored: () => Promise.resolve(),
    signOut: async (): Promise<void> => {
      state.signOutCalls += 1;

      if (state.signOutRejects) {
        throw new Error('session_not_found');
      }
    },
  } as unknown as AuthService;

  return { service, state };
}
