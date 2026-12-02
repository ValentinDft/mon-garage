import { Component, computed, inject, signal } from '@angular/core';
import type { FieldTree } from '@angular/forms/signals';
import { email, form, FormField, FormRoot, required, schema } from '@angular/forms/signals';
import { ActivatedRoute, Router } from '@angular/router';

import { AuthFailure, AuthService } from '../../../core/services/auth.service';
import type { Credentials } from '../../../core/services/auth.service';

/** Où l'on atterrit après connexion, faute de `redirectTo` dans l'URL. */
const DEFAULT_DESTINATION = '/';

/** Repli si l'échec ne vient pas de Supabase (bug, souci de navigation). */
const UNEXPECTED_ERROR_MESSAGE = 'Une erreur inattendue est survenue. Réessayez.';

/**
 * Validation du formulaire.
 *
 * Aucune contrainte de longueur sur le mot de passe : à la connexion c'est le
 * serveur qui tranche, et un mot de passe plus ancien que les règles actuelles
 * serait refusé à tort avant même d'être envoyé.
 */
const LOGIN_SCHEMA = schema<Credentials>((path) => {
  required(path.email, { message: 'Renseignez votre adresse email.' });
  email(path.email, { message: 'Cette adresse email n’est pas valide.' });

  required(path.password, { message: 'Renseignez votre mot de passe.' });
});

/**
 * Écran de connexion — maquettes « M1 · Connexion » et « 01 · Connexion ».
 *
 * Premier écran de l'app, puisque la connexion est obligatoire. Pas de lien
 * d'inscription : les comptes sont créés depuis le dashboard Supabase.
 */
@Component({
  selector: 'app-login',
  imports: [FormField, FormRoot],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /** Échec de la dernière tentative, affiché en tête de card. */
  protected readonly authError = signal<string | null>(null);

  private readonly credentials = signal<Credentials>({ email: '', password: '' });

  /**
   * `submission` branche l'action sur la soumission du `<form>` : c'est la
   * directive `formRoot` du template qui la déclenche, et elle tient à jour
   * `submitting()` pour l'état de chargement du bouton.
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

      // Un envoi sur formulaire invalide n'exécute pas `action` : sans ça,
      // l'échec de la tentative précédente resterait affiché à côté des
      // erreurs de champ, alors qu'il ne décrit plus rien.
      onInvalid: () => {
        this.authError.set(null);
      },
    },
  });

  protected readonly emailError = computed(() => this.fieldError(this.loginForm.email));
  protected readonly passwordError = computed(() => this.fieldError(this.loginForm.password));

  /**
   * Premier message d'erreur d'un champ, une fois celui-ci visité — `submit()`
   * marque tout le formulaire comme visité, donc un envoi à vide les révèle.
   */
  private fieldError(field: FieldTree<string>): string | undefined {
    const state = field();

    return state.touched() && state.invalid() ? state.errors().at(0)?.message : undefined;
  }

  /** Destination demandée par le guard, ou le tableau de bord par défaut. */
  private destination(): string {
    const requested = this.route.snapshot.queryParamMap.get('redirectTo');

    // On n'accepte qu'un chemin interne : `//hote` serait compris comme une
    // URL protocole-relative, donc une redirection hors de l'app.
    if (requested !== null && requested.startsWith('/') && !requested.startsWith('//')) {
      return requested;
    }

    return DEFAULT_DESTINATION;
  }
}
