import { TestBed } from '@angular/core/testing';
import type {
  ActivatedRouteSnapshot,
  GuardResult,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { provideRouter, Router } from '@angular/router';

import { AuthService } from '@core/services/auth.service';
import { authGuard } from './auth.guard';

const route = {} as ActivatedRouteSnapshot;

function stateFor(url: string): RouterStateSnapshot {
  return { url } as RouterStateSnapshot;
}

describe('authGuard', () => {
  /**
   * Double of `AuthService`: `restore()` stands for the late
   * `INITIAL_SESSION` emission of the Supabase client.
   *
   * @param authenticated Whether the guard should see a session.
   * @returns The trigger that completes the restore.
   */
  function provideAuth(authenticated: boolean) {
    let restore!: () => void;
    const restored = new Promise<void>((resolve) => {
      restore = resolve;
    });

    const authService = {
      whenRestored: () => restored,
      isAuthenticated: () => authenticated,
    } as unknown as AuthService;

    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: authService }],
    });

    return { restore };
  }

  function activate(url: string): Promise<GuardResult> {
    return TestBed.runInInjectionContext(() =>
      authGuard(route, stateFor(url)),
    ) as Promise<GuardResult>;
  }

  it('lets a signed-in user through', async () => {
    const { restore } = provideAuth(true);
    const decision = activate('/garage');

    restore();

    await expect(decision).resolves.toBe(true);
  });

  it('waits for the session restore before deciding', async () => {
    const { restore } = provideAuth(true);
    const decision = activate('/garage');
    let decided = false;

    void decision.then(() => (decided = true));
    await Promise.resolve();
    expect(decided).toBe(false);

    restore();

    await expect(decision).resolves.toBe(true);
  });

  it('redirects to the login keeping the requested page', async () => {
    const { restore } = provideAuth(false);
    const decision = activate('/garage/42');

    restore();

    const router = TestBed.inject(Router);
    expect(router.serializeUrl((await decision) as UrlTree)).toBe(
      '/login?redirectTo=%2Fgarage%2F42',
    );
  });

  it('adds no redirectTo from the root', async () => {
    const { restore } = provideAuth(false);
    const decision = activate('/');

    restore();

    const router = TestBed.inject(Router);
    expect(router.serializeUrl((await decision) as UrlTree)).toBe('/login');
  });
});
