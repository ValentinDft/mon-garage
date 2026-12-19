import { TestBed } from '@angular/core/testing';

import type { SupabaseServiceMockState } from '@core/mocks/supabase.service.mock';
import { createSupabaseServiceMock, sessionFor } from '@core/mocks/supabase.service.mock';
import { AuthFailure, AuthService } from './auth.service';
import { SupabaseService } from './supabase.service';

describe('AuthService', () => {
  let auth: SupabaseServiceMockState;

  function createService(): AuthService {
    const supabase = createSupabaseServiceMock();
    auth = supabase.state;

    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: supabase.service }],
    });

    return TestBed.inject(AuthService);
  }

  describe('session state', () => {
    it('starts signed out as long as the session is not restored', () => {
      const service = createService();

      expect(service.isAuthenticated()).toBe(false);
      expect(service.session()).toBeNull();
      expect(service.user()).toBeNull();
    });

    it('exposes the session read back at start-up', async () => {
      const service = createService();

      auth.emit('INITIAL_SESSION', sessionFor('user-1'));

      await expect(service.whenRestored()).resolves.toBeUndefined();
      expect(service.isAuthenticated()).toBe(true);
      expect(service.user()?.id).toBe('user-1');
    });

    it('completes the restore even without a stored session', async () => {
      const service = createService();

      auth.emit('INITIAL_SESSION', null);

      await expect(service.whenRestored()).resolves.toBeUndefined();
      expect(service.isAuthenticated()).toBe(false);
    });

    it('follows the sign-ins and sign-outs that come after', () => {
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
    it('sends the username as metadata, for the handle_new_user trigger', async () => {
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

    it('reports that an email confirmation is awaited when no session is opened', async () => {
      const service = createService();
      auth.signUp.mockResolvedValue({ data: { session: null }, error: null });

      const result = await service.signUp({
        email: 'valentin@example.com',
        password: 'motdepasse',
        username: 'valentin',
      });

      expect(result.needsEmailConfirmation).toBe(true);
    });

    it('translates an account that already exists', async () => {
      const service = createService();
      auth.signUp.mockResolvedValue({ data: { session: null }, error: { code: 'email_exists' } });

      await expect(
        service.signUp({ email: 'a@b.fr', password: 'motdepasse', username: 'valentin' }),
      ).rejects.toThrow('Un compte existe déjà avec cette adresse email.');
    });
  });

  describe('signIn', () => {
    it('opens the session with an email and a password', async () => {
      const service = createService();
      auth.signInWithPassword.mockResolvedValue({ error: null });

      await service.signIn({ email: 'valentin@example.com', password: 'motdepasse' });

      expect(auth.signInWithPassword).toHaveBeenCalledWith({
        email: 'valentin@example.com',
        password: 'motdepasse',
      });
    });

    it('translates invalid credentials into a displayable message', async () => {
      const service = createService();
      auth.signInWithPassword.mockResolvedValue({ error: { code: 'invalid_credentials' } });

      const failure = await service
        .signIn({ email: 'valentin@example.com', password: 'faux' })
        .catch((error: unknown) => error);

      expect(failure).toBeInstanceOf(AuthFailure);
      expect((failure as AuthFailure).message).toBe('Email ou mot de passe incorrect.');
      expect((failure as AuthFailure).code).toBe('invalid_credentials');
    });

    it('falls back to a generic message for an unknown code', async () => {
      const service = createService();
      auth.signInWithPassword.mockResolvedValue({ error: { code: undefined } });

      await expect(service.signIn({ email: 'a@b.fr', password: 'motdepasse' })).rejects.toThrow(
        'Une erreur est survenue. Réessayez dans un instant.',
      );
    });
  });

  describe('signOut', () => {
    it('closes the session', async () => {
      const service = createService();
      auth.signOut.mockResolvedValue({ error: null });

      await expect(service.signOut()).resolves.toBeUndefined();
    });

    it('does not fail on a session already invalid on the server', async () => {
      const service = createService();
      auth.signOut.mockResolvedValue({ error: { code: 'session_not_found' } });

      await expect(service.signOut()).resolves.toBeUndefined();
    });
  });

  describe('resetPassword', () => {
    it('passes an absolute return URL', async () => {
      const service = createService();
      auth.resetPasswordForEmail.mockResolvedValue({ error: null });

      await service.resetPassword('valentin@example.com');

      expect(auth.resetPasswordForEmail).toHaveBeenCalledWith('valentin@example.com', {
        redirectTo: new URL('/login', document.location.origin).href,
      });
    });
  });
});
