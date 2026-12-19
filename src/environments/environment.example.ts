/**
 * Configuration template — to be copied as `environment.ts`, which git does
 * not track:
 *
 *   cp src/environments/environment.example.ts src/environments/environment.ts
 *
 * Both values sit in the Supabase dashboard, under Project Settings → API.
 * Take the `anon` / `public` key, never the `service_role` one: that one goes
 * around RLS and has no business in a front-end bundle.
 *
 * The `anon` key ends up in the bundle shipped to the browser anyway — that is
 * assumed, its security rests entirely on the RLS policies.
 */
export const environment = {
  supabase: {
    url: 'https://votre-projet.supabase.co',
    anonKey: 'votre-cle-anon',
  },
};
