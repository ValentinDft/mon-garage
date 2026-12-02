import { TestBed } from '@angular/core/testing';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';

import { AuthFailure, AuthService } from './auth.service';
import { SupabaseService } from './supabase.service';

type AuthStateCallback = (event: AuthChangeEvent, session: Session | null) => void;

/**
 * Double de `supabase.auth`. Le vrai client émet `INITIAL_SESSION` de lui-même
 * dès l'abonnement ; ici c'est le test qui déclenche les émissions, pour
 * pouvoir observer l'état *avant* la restauration.
 */
class SupabaseAuthStub {
  private callback: AuthStateCallback | null = null;

  readonly signUp = vi.fn();
  readonly signInWithPassword = vi.fn();
  readonly signOut = vi.fn();
  readonly resetPasswordForEmail = vi.fn();

  onAuthStateChange(callback: AuthStateCallback) {
    this.callback = callback;

    return { data: { subscription: { unsubscribe: () => undefined } } };
  }

  emit(event: AuthChangeEvent, session: Session | null): void {
    this.callback?.(event, session);
  }
}

/** Session minimale : le service ne lit que `user`. */
function sessionFor(userId: string): Session {
  return { user: { id: userId } } as unknown as Session;
}

describe('AuthService', () => {
  let auth: SupabaseAuthStub;

  function createService(): AuthService {
    auth = new SupabaseAuthStub();

    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: { auth } as unknown as SupabaseService }],
    });

    return TestBed.inject(AuthService);
  }

  describe('état de session', () => {
    it('part déconnecté tant que la session n’est pas restaurée', () => {
      const service = createService();

      expect(service.isAuthenticated()).toBe(false);
      expect(service.session()).toBeNull();
      expect(service.user()).toBeNull();
    });

    it('expose la session relue au démarrage', async () => {
      const service = createService();

      auth.emit('INITIAL_SESSION', sessionFor('user-1'));

      await expect(service.whenRestored()).resolves.toBeUndefined();
      expect(service.isAuthenticated()).toBe(true);
      expect(service.user()?.id).toBe('user-1');
    });

    it('termine la restauration même sans session stockée', async () => {
      const service = createService();

      auth.emit('INITIAL_SESSION', null);

      await expect(service.whenRestored()).resolves.toBeUndefined();
      expect(service.isAuthenticated()).toBe(false);
    });

    it('suit les connexions et déconnexions qui suivent', () => {
      const service = createService();

      auth.emit('INITIAL_SESSION', null);
      auth.emit('SIGNED_IN', sessionFor('user-1'));
      expect(service.isAuthenticated()).toBe(true);

      auth.emit('SIGNED_OUT', null);
      expect(service.isAuthenticated()).toBe(false);
      expect(service.user()).toBeNull();
    });
  });

  describe('signUp', () => {
    it('envoie le pseudo en métadonnées, pour le trigger handle_new_user', async () => {
      const service = createService();
      auth.signUp.mockResolvedValue({ data: { session: sessionFor('user-1') }, error: null });

      const result = await service.signUp({
        email: 'valentin@example.com',
        password: 'motdepasse',
        username: 'valentin',
      });

      expect(auth.signUp).toHaveBeenCalledWith({
        email: 'valentin@example.com',
        password: 'motdepasse',
        options: { data: { username: 'valentin' } },
      });
      expect(result.needsEmailConfirmation).toBe(false);
    });

    it('signale qu’une confirmation d’email est attendue quand aucune session n’est ouverte', async () => {
      const service = createService();
      auth.signUp.mockResolvedValue({ data: { session: null }, error: null });

      const result = await service.signUp({
        email: 'valentin@example.com',
        password: 'motdepasse',
        username: 'valentin',
      });

      expect(result.needsEmailConfirmation).toBe(true);
    });

    it('traduit un compte déjà existant', async () => {
      const service = createService();
      auth.signUp.mockResolvedValue({ data: { session: null }, error: { code: 'email_exists' } });

      await expect(
        service.signUp({ email: 'a@b.fr', password: 'motdepasse', username: 'valentin' }),
      ).rejects.toThrow('Un compte existe déjà avec cette adresse email.');
    });
  });

  describe('signIn', () => {
    it('ouvre la session par email et mot de passe', async () => {
      const service = createService();
      auth.signInWithPassword.mockResolvedValue({ error: null });

      await service.signIn({ email: 'valentin@example.com', password: 'motdepasse' });

      expect(auth.signInWithPassword).toHaveBeenCalledWith({
        email: 'valentin@example.com',
        password: 'motdepasse',
      });
    });

    it('traduit des identifiants invalides en message affichable', async () => {
      const service = createService();
      auth.signInWithPassword.mockResolvedValue({ error: { code: 'invalid_credentials' } });

      const failure = await service
        .signIn({ email: 'valentin@example.com', password: 'faux' })
        .catch((error: unknown) => error);

      expect(failure).toBeInstanceOf(AuthFailure);
      expect((failure as AuthFailure).message).toBe('Email ou mot de passe incorrect.');
      expect((failure as AuthFailure).code).toBe('invalid_credentials');
    });

    it('retombe sur un message générique pour un code inconnu', async () => {
      const service = createService();
      auth.signInWithPassword.mockResolvedValue({ error: { code: undefined } });

      await expect(service.signIn({ email: 'a@b.fr', password: 'motdepasse' })).rejects.toThrow(
        'Une erreur est survenue. Réessayez dans un instant.',
      );
    });
  });

  describe('signOut', () => {
    it('ferme la session', async () => {
      const service = createService();
      auth.signOut.mockResolvedValue({ error: null });

      await expect(service.signOut()).resolves.toBeUndefined();
    });

    it('n’échoue pas sur une session déjà invalide côté serveur', async () => {
      const service = createService();
      auth.signOut.mockResolvedValue({ error: { code: 'session_not_found' } });

      await expect(service.signOut()).resolves.toBeUndefined();
    });
  });

  describe('resetPassword', () => {
    it('passe une URL de retour absolue', async () => {
      const service = createService();
      auth.resetPasswordForEmail.mockResolvedValue({ error: null });

      await service.resetPassword('valentin@example.com');

      expect(auth.resetPasswordForEmail).toHaveBeenCalledWith('valentin@example.com', {
        redirectTo: new URL('/login', document.location.origin).href,
      });
    });
  });
});
