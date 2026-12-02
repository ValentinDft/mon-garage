import { computed, DOCUMENT, inject, Service, signal } from '@angular/core';
import type { AuthError, Session, User } from '@supabase/supabase-js';

import { SupabaseService } from './supabase.service';

/** Identifiants de connexion. */
export interface Credentials {
  email: string;
  password: string;
}

/**
 * Identifiants d'inscription. Le pseudo n'est pas écrit dans `profiles` ici :
 * il part dans les métadonnées de `auth.users`, où le trigger
 * `handle_new_user` le recopie à la création du compte.
 */
export interface Registration extends Credentials {
  username: string;
}

/** Résultat d'une inscription. */
export interface SignUpResult {
  /**
   * `true` quand Supabase n'ouvre pas de session immédiatement : la
   * confirmation d'email est activée sur le projet, l'utilisateur doit d'abord
   * cliquer sur le lien reçu.
   */
  needsEmailConfirmation: boolean;
}

/** Échec d'authentification déjà traduit : le message est affichable tel quel. */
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
 * Messages affichés à l'utilisateur, indexés par `AuthError.code` — et non par
 * le statut HTTP, qui agrège trop de cas différents pour être parlant.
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

/** Repli : couvre les pannes réseau et les codes non traduits. */
const DEFAULT_AUTH_ERROR_MESSAGE = 'Une erreur est survenue. Réessayez dans un instant.';

/**
 * Destination du lien de réinitialisation de mot de passe.
 *
 * À repointer sur l'écran de définition du nouveau mot de passe quand il
 * existera (MG-9). D'ici là le lien ramène au login, où `detectSessionInUrl`
 * ouvre déjà la session de récupération.
 */
const PASSWORD_RECOVERY_PATH = '/login';

/**
 * Session utilisateur : état courant et actions du cycle de vie.
 *
 * La connexion est obligatoire dans MonGarage, donc tout part d'ici. Le signal
 * de session n'a qu'un seul canal d'écriture, `onAuthStateChange`, qui couvre
 * autant la session relue du stockage au démarrage que les connexions,
 * déconnexions et renouvellements de jeton qui suivent.
 *
 * Les méthodes lèvent une `AuthFailure` plutôt que de renvoyer l'erreur brute
 * de Supabase : les écrans n'ont qu'à afficher `message`.
 *
 * `signUp` et `resetPassword` n'ont pas encore d'appelant : les écrans
 * correspondants sont les tickets MG-8 et MG-9. Ce n'est pas du code mort.
 */
@Service()
export class AuthService {
  private readonly supabase = inject(SupabaseService);
  private readonly document = inject(DOCUMENT);

  private readonly _session = signal<Session | null>(null);

  /** Session Supabase courante, `null` hors connexion. */
  readonly session = this._session.asReadonly();

  /** Utilisateur connecté, `null` hors connexion. */
  readonly user = computed<User | null>(() => this._session()?.user ?? null);

  /** Lu par `auth.guard.ts` et par les écrans conditionnés à la connexion. */
  readonly isAuthenticated = computed(() => this._session() !== null);

  /** Résolue à la première émission de `onAuthStateChange`, cf. `whenRestored`. */
  private readonly restored: Promise<void>;

  constructor() {
    this.restored = new Promise<void>((resolve) => {
      // `onAuthStateChange` émet `INITIAL_SESSION` dès l'abonnement — la
      // session relue du localStorage, ou `null` s'il n'y en a aucune — puis
      // chaque connexion, déconnexion et renouvellement de jeton. La première
      // émission, quelle que soit sa charge, marque la restauration terminée.
      this.supabase.auth.onAuthStateChange((_event, session) => {
        this._session.set(session);
        resolve();
      });
    });
  }

  /**
   * À attendre avant toute décision de redirection.
   *
   * La relecture de la session est asynchrone : sans cette attente, un simple
   * rafraîchissement de page verrait `isAuthenticated()` encore à `false` et
   * renverrait un utilisateur connecté vers `/login`.
   */
  whenRestored(): Promise<void> {
    return this.restored;
  }

  /**
   * Crée le compte et, si la confirmation d'email est désactivée sur le projet
   * Supabase, ouvre directement la session.
   */
  async signUp({ email, password, username }: Registration): Promise<SignUpResult> {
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

  /** Ouvre la session par email et mot de passe. */
  async signIn({ email, password }: Credentials): Promise<void> {
    const { error } = await this.supabase.auth.signInWithPassword({ email, password });

    if (error) {
      throw this.describe(error);
    }
  }

  /**
   * Ferme la session.
   *
   * Une session déjà invalide côté serveur n'est pas une erreur à remonter :
   * le stockage local est purgé dans tous les cas, l'utilisateur se retrouve
   * bien déconnecté.
   */
  async signOut(): Promise<void> {
    const { error } = await this.supabase.auth.signOut();

    if (error && error.code !== 'session_not_found') {
      throw this.describe(error);
    }
  }

  /**
   * Envoie le lien de réinitialisation de mot de passe.
   *
   * L'appel réussit que l'adresse existe ou non — c'est voulu : le message de
   * confirmation côté écran doit rester neutre pour ne pas révéler quels
   * comptes existent.
   */
  async resetPassword(email: string): Promise<void> {
    const { error } = await this.supabase.auth.resetPasswordForEmail(email, {
      redirectTo: new URL(PASSWORD_RECOVERY_PATH, this.document.location.origin).href,
    });

    if (error) {
      throw this.describe(error);
    }
  }

  /** Traduit une erreur Supabase en échec affichable. */
  private describe(error: AuthError): AuthFailure {
    const message = error.code ? AUTH_ERROR_MESSAGES[error.code] : undefined;

    return new AuthFailure(message ?? DEFAULT_AUTH_ERROR_MESSAGE, error.code);
  }
}
