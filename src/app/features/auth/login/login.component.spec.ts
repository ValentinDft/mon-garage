import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';

import { AuthFailure, AuthService } from '../../../core/services/auth.service';
import { LoginComponent } from './login.component';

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

  const fixture = TestBed.createComponent(LoginComponent);
  const navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

  return { fixture, signIn, navigateByUrl };
}

function element<T extends HTMLElement>(
  fixture: ComponentFixture<LoginComponent>,
  selector: string,
) {
  const found = (fixture.nativeElement as HTMLElement).querySelector<T>(selector);

  if (found === null) {
    throw new Error(`Sélecteur absent du template : ${selector}`);
  }

  return found;
}

async function fill(
  fixture: ComponentFixture<LoginComponent>,
  selector: string,
  value: string,
): Promise<void> {
  const input = element<HTMLInputElement>(fixture, selector);
  input.value = value;
  input.dispatchEvent(new Event('input'));

  await fixture.whenStable();
}

async function submit(fixture: ComponentFixture<LoginComponent>): Promise<void> {
  element<HTMLFormElement>(fixture, 'form').dispatchEvent(new Event('submit'));

  await fixture.whenStable();
}

describe('LoginComponent', () => {
  it('affiche l’enseigne et les deux champs', async () => {
    const { fixture } = setup();
    await fixture.whenStable();

    expect(element(fixture, 'h1').textContent).toContain('MonGarage');
    expect(element(fixture, 'label[for="login-email"]').textContent).toContain('Adresse email');
    expect(element<HTMLInputElement>(fixture, '#login-password').type).toBe('password');
  });

  it('révèle les erreurs de champ sur un envoi à vide, sans appeler Supabase', async () => {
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

  it('refuse une adresse email mal formée', async () => {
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

  it('connecte puis redirige vers le tableau de bord', async () => {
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

  it('revient sur la route demandée avant la redirection du guard', async () => {
    const { fixture, navigateByUrl } = setup({ redirectTo: '/garage/42' });
    await fixture.whenStable();

    await fill(fixture, '#login-email', 'valentin@example.com');
    await fill(fixture, '#login-password', 'motdepasse');
    await submit(fixture);

    expect(navigateByUrl).toHaveBeenCalledWith('/garage/42');
  });

  it('ignore une destination hors de l’app', async () => {
    const { fixture, navigateByUrl } = setup({ redirectTo: '//ailleurs.test/phishing' });
    await fixture.whenStable();

    await fill(fixture, '#login-email', 'valentin@example.com');
    await fill(fixture, '#login-password', 'motdepasse');
    await submit(fixture);

    expect(navigateByUrl).toHaveBeenCalledWith('/');
  });

  it('affiche le message d’échec de Supabase et ne redirige pas', async () => {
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

  it('retire le message d’échec dès la tentative suivante', async () => {
    const { fixture, signIn } = setup();
    signIn.mockRejectedValue(
      new AuthFailure('Email ou mot de passe incorrect.', 'invalid_credentials'),
    );
    await fixture.whenStable();

    await fill(fixture, '#login-email', 'valentin@example.com');
    await fill(fixture, '#login-password', 'faux');
    await submit(fixture);
    expect(element(fixture, '[role="alert"]')).toBeTruthy();

    // Formulaire redevenu invalide : l'envoi ne part pas, mais l'échec
    // précédent ne décrit plus rien et ne doit pas rester affiché.
    await fill(fixture, '#login-email', '');
    await submit(fixture);

    expect((fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')).toBeNull();
  });
});
