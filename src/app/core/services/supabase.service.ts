import { Service } from '@angular/core';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@core/models/database.types';
import { environment } from '@env';

/** Values of the `environment.example.ts` template, pointing at no project. */
const PLACEHOLDER_VALUES = ['https://votre-projet.supabase.co', 'votre-cle-anon'];

/**
 * Single entry point to Supabase. The client is built here and nowhere else:
 * no component or service may import `createClient` directly. Domain services
 * (vehicle, fuel-log, expense…) consume `client` and are the only ones to know
 * the `snake_case` column names.
 */
@Service()
export class SupabaseService {
  public readonly client: SupabaseClient<Database>;

  constructor() {
    const { url, anonKey } = environment.supabase;

    if (PLACEHOLDER_VALUES.includes(url) || PLACEHOLDER_VALUES.includes(anonKey)) {
      throw new Error(
        'Configuration Supabase manquante : copiez src/environments/environment.example.ts ' +
          'en environment.ts et renseignez l’URL du projet et la clé anon.',
      );
    }

    this.client = createClient<Database>(url, anonKey, {
      auth: {
        // The session is kept in localStorage and refreshed in the background:
        // the app is an installed PWA, it has to stay signed in between two
        // launches. `detectSessionInUrl` handles the email confirmation and
        // password reset links.
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }

  /**
   * Shortcut to the auth API, consumed by `auth.service.ts`.
   *
   * @returns The auth client of the shared Supabase client.
   */
  public get auth(): SupabaseClient<Database>['auth'] {
    return this.client.auth;
  }
}
