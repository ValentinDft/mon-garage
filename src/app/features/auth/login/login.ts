import { Component, computed, inject, signal } from '@angular/core';
import type { FieldTree } from '@angular/forms/signals';
import { email, form, FormField, FormRoot, required, schema } from '@angular/forms/signals';
import { ActivatedRoute, Router } from '@angular/router';

import { AuthFailure, AuthService } from '@core/services/auth.service';
import type { Credentials } from '@core/services/auth.service';

/** Where signing in lands, absent a `redirectTo` in the URL. */
const DEFAULT_DESTINATION = '/';

/** Fallback when the failure does not come from Supabase (bug, navigation). */
const UNEXPECTED_ERROR_MESSAGE = 'Une erreur inattendue est survenue. Réessayez.';

/**
 * Form validation. No length constraint on the password: on sign-in the server
 * decides, and a password older than the current rules would be wrongly turned
 * down before even being sent.
 */
const LOGIN_SCHEMA = schema<Credentials>((path) => {
  required(path.email, { message: 'Renseignez votre adresse email.' });
  email(path.email, { message: 'Cette adresse email n’est pas valide.' });

  required(path.password, { message: 'Renseignez votre mot de passe.' });
});

/**
 * Sign-in screen — maquettes « M1 · Connexion » and « 01 · Connexion ». First
 * screen of the app, since signing in is mandatory. No sign-up link: accounts
 * are created from the Supabase dashboard.
 */
@Component({
  selector: 'app-login',
  imports: [FormField, FormRoot],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /** Failure of the last attempt, shown at the top of the card. */
  protected readonly authError = signal<string | null>(null);

  private readonly credentials = signal<Credentials>({ email: '', password: '' });

  /**
   * `submission` wires the action onto the `<form>` submit: the `formRoot`
   * directive of the template triggers it, and it keeps `submitting()` up to
   * date for the loading state of the button.
   */
  protected readonly loginForm = form(this.credentials, LOGIN_SCHEMA, {
    submission: {
      action: async () => {
        this.authError.set(null);

        try {
          await this.authService.signIn(this.credentials());
        } catch (error) {
          this.authError.set(
            error instanceof AuthFailure ? error.message : UNEXPECTED_ERROR_MESSAGE,
          );

          return;
        }

        await this.router.navigateByUrl(this.destination());
      },

      // Submitting an invalid form never runs `action`: without this, the
      // failure of the previous attempt would stay on screen next to the field
      // errors, while describing nothing any more.
      onInvalid: () => {
        this.authError.set(null);
      },
    },
  });

  protected readonly emailError = computed(() => this.fieldError(this.loginForm.email));
  protected readonly passwordError = computed(() => this.fieldError(this.loginForm.password));

  /**
   * First error message of a field, once it has been visited — `submit()`
   * marks the whole form as visited, so an empty submit reveals them all.
   *
   * @param field Field to read the state of.
   * @returns The message to display, or `undefined` while there is none.
   */
  private fieldError(field: FieldTree<string>): string | undefined {
    const state = field();

    return state.touched() && state.invalid() ? state.errors().at(0)?.message : undefined;
  }

  /**
   * Destination asked for by the guard, or the dashboard by default. Only an
   * internal path is accepted: `//host` would read as a protocol-relative URL,
   * hence a redirection out of the app.
   *
   * @returns The path to navigate to after signing in.
   */
  private destination(): string {
    const requested = this.route.snapshot.queryParamMap.get('redirectTo');

    if (requested !== null && requested.startsWith('/') && !requested.startsWith('//')) {
      return requested;
    }

    return DEFAULT_DESTINATION;
  }
}
