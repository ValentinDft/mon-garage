import { computed, DOCUMENT, inject, Service, signal } from '@angular/core';
import type { AuthError, Session, User } from '@supabase/supabase-js';

import { SupabaseService } from './supabase.service';

/** Credentials of a sign-in. */
export interface Credentials {
  email: string;
  password: string;
}

/** Credentials of a sign-up; the username travels in the metadata of `auth.users`. */
export interface Registration extends Credentials {
  username: string;
}

/** Outcome of a sign-up, telling whether the user still has to confirm their email. */
export interface SignUpResult {
  needsEmailConfirmation: boolean;
}

/** Authentication failure already translated: `message` is displayable as is. */
export class AuthFailure extends Error {
  constructor(
    message: string,
    readonly code: string | undefined,
  ) {
    super(message);
    this.name = 'AuthFailure';
  }
}

/**
 * Messages shown to the user, keyed by `AuthError.code` rather than by HTTP
 * status, which lumps together too many different cases to be of any use.
 */
const AUTH_ERROR_MESSAGES: Record<string, string | undefined> = {
  invalid_credentials: 'Email ou mot de passe incorrect.',
  email_not_confirmed: 'Adresse email pas encore confirmée : ouvrez le lien reçu par email.',
  email_address_invalid: 'Cette adresse email n’est pas valide.',
  email_exists: 'Un compte existe déjà avec cette adresse email.',
  user_already_exists: 'Un compte existe déjà avec cette adresse email.',
  weak_password: 'Mot de passe trop faible : six caractères au minimum.',
  same_password: 'Le nouveau mot de passe doit être différent de l’ancien.',
  validation_failed: 'Vérifiez les informations saisies.',
  over_request_rate_limit: 'Trop de tentatives. Réessayez dans quelques minutes.',
  over_email_send_rate_limit: 'Trop d’emails envoyés. Réessayez dans quelques minutes.',
  signup_disabled: 'Les inscriptions sont fermées pour le moment.',
  user_banned: 'Ce compte est suspendu.',
};

/** Fallback covering network failures and untranslated codes. */
const DEFAULT_AUTH_ERROR_MESSAGE = 'Une erreur est survenue. Réessayez dans un instant.';

/**
 * Where the password reset link lands. To be repointed at the new-password
 * screen once it exists (MG-9); until then the link comes back to the login,
 * where `detectSessionInUrl` already opens the recovery session.
 */
const PASSWORD_RECOVERY_PATH = '/login';

/**
 * User session: current state and lifecycle actions. Everything starts here,
 * since signing in is mandatory in MonGarage.
 *
 * The session signal has a single write channel, `onAuthStateChange`, which
 * covers the session read back from storage at start-up as much as the
 * sign-ins, sign-outs and token refreshes that follow. The methods throw an
 * `AuthFailure` rather than Supabase's raw error, so screens only display
 * `message`.
 *
 * `signUp` and `resetPassword` have no caller yet: their screens are tickets
 * MG-8 and MG-9. That is not dead code.
 */
@Service()
export class AuthService {
  private readonly supabase = inject(SupabaseService);
  private readonly document = inject(DOCUMENT);

  private readonly _session = signal<Session | null>(null);

  /** Current Supabase session, `null` when signed out. */
  public readonly session = this._session.asReadonly();

  /** Signed-in user, `null` when signed out. */
  public readonly user = computed<User | null>(() => this._session()?.user ?? null);

  /** Read by `auth.guard.ts` and by the screens that depend on a session. */
  public readonly isAuthenticated = computed(() => this._session() !== null);

  private readonly restored: Promise<void>;

  constructor() {
    this.restored = new Promise<void>((resolve) => {
      // `onAuthStateChange` emits `INITIAL_SESSION` as soon as it subscribes —
      // the session read back from localStorage, or `null` if there is none —
      // then every sign-in, sign-out and token refresh. The first emission,
      // whatever it carries, marks the restore as done.
      this.supabase.auth.onAuthStateChange((_event, session) => {
        this._session.set(session);
        resolve();
      });
    });
  }

  /**
   * To be awaited before deciding on any redirection: reading the session back
   * is asynchronous, and without it a mere page refresh would see
   * `isAuthenticated()` still false and send a signed-in user to `/login`.
   *
   * @returns Once the first `onAuthStateChange` emission has landed.
   */
  public whenRestored(): Promise<void> {
    return this.restored;
  }

  /**
   * Creates the account and, when email confirmation is disabled on the
   * Supabase project, opens the session straight away.
   *
   * @param registration Email, password and username of the new account.
   * @returns Whether the user still has to confirm their email.
   */
  public async signUp({ email, password, username }: Registration): Promise<SignUpResult> {
    const { data, error } = await this.supabase.auth.signUp({
      email,
      password,
      options: { data: { username } },
    });

    if (error) {
      throw this.describe(error);
    }

    return { needsEmailConfirmation: data.session === null };
  }

  /**
   * Opens the session with an email and a password.
   *
   * @param credentials Email and password to sign in with.
   */
  public async signIn({ email, password }: Credentials): Promise<void> {
    const { error } = await this.supabase.auth.signInWithPassword({ email, password });

    if (error) {
      throw this.describe(error);
    }
  }

  /**
   * Closes the session. A session already invalid on the server is not an
   * error worth raising: local storage is cleared either way, so the user does
   * end up signed out.
   */
  public async signOut(): Promise<void> {
    const { error } = await this.supabase.auth.signOut();

    if (error && error.code !== 'session_not_found') {
      throw this.describe(error);
    }
  }

  /**
   * Sends the password reset link. The call succeeds whether the address
   * exists or not — deliberately: the confirmation shown on screen has to stay
   * neutral so it never reveals which accounts exist.
   *
   * @param email Address to send the reset link to.
   */
  public async resetPassword(email: string): Promise<void> {
    const { error } = await this.supabase.auth.resetPasswordForEmail(email, {
      redirectTo: new URL(PASSWORD_RECOVERY_PATH, this.document.location.origin).href,
    });

    if (error) {
      throw this.describe(error);
    }
  }

  /**
   * Translates a Supabase error into a displayable failure.
   *
   * @param error Raw error returned by the Supabase auth client.
   * @returns The failure to hand over to the screen.
   */
  private describe(error: AuthError): AuthFailure {
    const message = error.code ? AUTH_ERROR_MESSAGES[error.code] : undefined;

    return new AuthFailure(message ?? DEFAULT_AUTH_ERROR_MESSAGE, error.code);
  }
}
