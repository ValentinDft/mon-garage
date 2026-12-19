import type { AuthChangeEvent, PostgrestError, Session } from '@supabase/supabase-js';

import type { SupabaseService } from '@core/services/supabase.service';

type AuthStateCallback = (event: AuthChangeEvent, session: Session | null) => void;

/** What PostgREST answers: rows, or an error, never both. */
export interface QueryResponse {
  data: unknown;
  error: PostgrestError | null;
}

/** One query a spec can assert on: the table hit and the chain that was built. */
export interface RecordedQuery {
  table: string;
  steps: { method: string; args: unknown[] }[];
}

/** The auth calls a spec asserts on, the emitter of state changes, and the query log. */
export interface SupabaseServiceMockState {
  signUp: ReturnType<typeof vi.fn>;
  signInWithPassword: ReturnType<typeof vi.fn>;
  signOut: ReturnType<typeof vi.fn>;
  resetPasswordForEmail: ReturnType<typeof vi.fn>;
  emit: (event: AuthChangeEvent, session: Session | null) => void;

  /** Queues what the next query on `table` resolves with; calls are consumed in order. */
  respondWith: (table: string, response: QueryResponse) => void;

  /** Every query run, in order. */
  queries: RecordedQuery[];
}

/** Double of `SupabaseService` and the state that drives it. */
export interface SupabaseServiceMock {
  service: SupabaseService;
  state: SupabaseServiceMockState;
}

/** What a table answers when a spec queued nothing for it. */
const EMPTY_RESPONSE: QueryResponse = { data: [], error: null };

/**
 * Stands in for a PostgREST query builder: every step returns the builder, and
 * awaiting it yields the queued response.
 *
 * @param record Where the chain of steps is written down for the spec to read.
 * @param resolve Hands over the response awaiting the builder should yield.
 * @returns The builder, shaped just enough for the services to chain on it.
 */
function createQueryBuilder(record: RecordedQuery, resolve: () => QueryResponse): unknown {
  const builder: Record<string, unknown> = {
    then: (onfulfilled: (value: QueryResponse) => unknown) =>
      Promise.resolve(resolve()).then(onfulfilled),
  };

  for (const method of [
    'select',
    'insert',
    'update',
    'delete',
    'eq',
    'order',
    'single',
    'maybeSingle',
  ]) {
    builder[method] = (...args: unknown[]) => {
      record.steps.push({ method, args });

      return builder;
    };
  }

  return builder;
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
  const queued = new Map<string, QueryResponse[]>();

  const state: SupabaseServiceMockState = {
    signUp: vi.fn(),
    signInWithPassword: vi.fn(),
    signOut: vi.fn(),
    resetPasswordForEmail: vi.fn(),
    emit: (event, session) => callback?.(event, session),

    respondWith: (table, response) => {
      queued.set(table, [...(queued.get(table) ?? []), response]);
    },

    queries: [],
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

  const client = {
    auth,
    from: (table: string) => {
      const record: RecordedQuery = { table, steps: [] };
      state.queries.push(record);

      return createQueryBuilder(record, () => queued.get(table)?.shift() ?? EMPTY_RESPONSE);
    },
  };

  return { service: { auth, client } as unknown as SupabaseService, state };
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

/**
 * Shorthand for a PostgREST error, which the services key their messages on.
 *
 * @param code Postgres error code, such as `42501` for an RLS refusal.
 * @returns A response carrying that error and no rows.
 */
export function errorResponse(code: string): QueryResponse {
  return { data: null, error: { code, message: code, details: '', hint: '' } as PostgrestError };
}
