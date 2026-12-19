import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';

import { AuthFailure, AuthService } from '@core/services/auth.service';
import { Login } from './login';

function setup(options: { redirectTo?: string } = {}) {
  const signIn = vi.fn().mockResolvedValue(undefined);
  const queryParams = options.redirectTo === undefined ? {} : { redirectTo: options.redirectTo };

  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: { signIn } as unknown as AuthService },
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { queryParamMap: convertToParamMap(queryParams) } },
      },
    ],
  });

  const fixture = TestBed.createComponent(Login);
  const navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

  return { fixture, signIn, navigateByUrl };
}

function element<T extends HTMLElement>(fixture: ComponentFixture<Login>, selector: string) {
  const found = (fixture.nativeElement as HTMLElement).querySelector<T>(selector);

  if (found === null) {
    throw new Error(`No element matching ${selector}`);
  }

  return found;
}

async function fill(
  fixture: ComponentFixture<Login>,
  selector: string,
  value: string,
): Promise<void> {
  const input = element<HTMLInputElement>(fixture, selector);
  input.value = value;
  input.dispatchEvent(new Event('input'));

  await fixture.whenStable();
}

async function submit(fixture: ComponentFixture<Login>): Promise<void> {
  element<HTMLFormElement>(fixture, 'form').dispatchEvent(new Event('submit'));

  await fixture.whenStable();
}

describe('Login', () => {
  it('shows the sign and both fields', async () => {
    const { fixture } = setup();
    await fixture.whenStable();

    expect(element(fixture, 'h1').textContent).toContain('MonGarage');
    expect(element(fixture, 'label[for="login-email"]').textContent).toContain('Adresse email');
    expect(element<HTMLInputElement>(fixture, '#login-password').type).toBe('password');
  });

  it('reveals the field errors on an empty submit, without calling Supabase', async () => {
    const { fixture, signIn } = setup();
    await fixture.whenStable();

    await submit(fixture);

    expect(element(fixture, '#login-email-error').textContent).toContain(
      'Renseignez votre adresse email.',
    );
    expect(element(fixture, '#login-password-error').textContent).toContain(
      'Renseignez votre mot de passe.',
    );
    expect(element(fixture, '#login-email').getAttribute('aria-invalid')).toBe('true');
    expect(signIn).not.toHaveBeenCalled();
  });

  it('turns down a malformed email address', async () => {
    const { fixture, signIn } = setup();
    await fixture.whenStable();

    await fill(fixture, '#login-email', 'valentin@');
    await fill(fixture, '#login-password', 'motdepasse');
    await submit(fixture);

    expect(element(fixture, '#login-email-error').textContent).toContain(
      'Cette adresse email n’est pas valide.',
    );
    expect(signIn).not.toHaveBeenCalled();
  });

  it('signs in then redirects to the dashboard', async () => {
    const { fixture, signIn, navigateByUrl } = setup();
    await fixture.whenStable();

    await fill(fixture, '#login-email', 'valentin@example.com');
    await fill(fixture, '#login-password', 'motdepasse');
    await submit(fixture);

    expect(signIn).toHaveBeenCalledWith({
      email: 'valentin@example.com',
      password: 'motdepasse',
    });
    expect(navigateByUrl).toHaveBeenCalledWith('/');
  });

  it('comes back to the route asked for before the guard redirected', async () => {
    const { fixture, navigateByUrl } = setup({ redirectTo: '/garage/42' });
    await fixture.whenStable();

    await fill(fixture, '#login-email', 'valentin@example.com');
    await fill(fixture, '#login-password', 'motdepasse');
    await submit(fixture);

    expect(navigateByUrl).toHaveBeenCalledWith('/garage/42');
  });

  it('ignores a destination outside the app', async () => {
    const { fixture, navigateByUrl } = setup({ redirectTo: '//ailleurs.test/phishing' });
    await fixture.whenStable();

    await fill(fixture, '#login-email', 'valentin@example.com');
    await fill(fixture, '#login-password', 'motdepasse');
    await submit(fixture);

    expect(navigateByUrl).toHaveBeenCalledWith('/');
  });

  it('shows the Supabase failure message and does not redirect', async () => {
    const { fixture, signIn, navigateByUrl } = setup();
    signIn.mockRejectedValue(
      new AuthFailure('Email ou mot de passe incorrect.', 'invalid_credentials'),
    );
    await fixture.whenStable();

    await fill(fixture, '#login-email', 'valentin@example.com');
    await fill(fixture, '#login-password', 'faux');
    await submit(fixture);

    const alert = element(fixture, '[role="alert"]');
    expect(alert.textContent).toContain('Email ou mot de passe incorrect.');
    expect(navigateByUrl).not.toHaveBeenCalled();
  });

  it('drops the failure message on the next attempt', async () => {
    const { fixture, signIn } = setup();
    signIn.mockRejectedValue(
      new AuthFailure('Email ou mot de passe incorrect.', 'invalid_credentials'),
    );
    await fixture.whenStable();

    await fill(fixture, '#login-email', 'valentin@example.com');
    await fill(fixture, '#login-password', 'faux');
    await submit(fixture);
    expect(element(fixture, '[role="alert"]')).toBeTruthy();

    // The form is invalid again, so nothing is sent — but the previous
    // failure describes nothing any more and must not stay on screen.
    await fill(fixture, '#login-email', '');
    await submit(fixture);

    expect((fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')).toBeNull();
  });
});
