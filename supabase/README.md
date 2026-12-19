# Base de données MonGarage

Les migrations sont versionnées ici et doivent être rejouées **dans l'ordre des
noms de fichiers**.

| Fichier                               | Contenu                                                            |
| ------------------------------------- | ------------------------------------------------------------------ |
| `20261114120000_init_schema.sql`      | les 7 tables, index, contraintes `CHECK`, vue `vehicle_current_km` |
| `20261114120100_rls_and_triggers.sql` | RLS sur toutes les tables, 3 triggers                              |

`verify_setup.sql` n'est pas une migration : c'est le contrôle d'après-coup,
en lecture seule.

## Appliquer le schéma

Sans la CLI Supabase, depuis le dashboard : **SQL Editor → New query**, coller le
contenu d'un fichier, exécuter, puis passer au suivant.

Avec la CLI (`brew install supabase/tap/supabase`) :

```bash
supabase link --project-ref <project-ref>
supabase db push
```

Ensuite, renseigner l'URL et la clé `anon` dans `src/environments/environment.ts`
(voir `environment.example.ts`).

## Vérifier

Coller `verify_setup.sql` dans le SQL Editor : il contrôle la structure
(7 tables, RLS activée, 11 policies, 3 triggers, `security_invoker` sur la vue)
et renvoie une ligne par point, toutes attendues à ✅. En lecture seule, à
rejouer après chaque migration.

Restent trois vérifications de comportement, qui demandent un véhicule donc un
compte réel — à faire au passage de MG-7 :

- créer un véhicule crée automatiquement son rappel `inspection` avec
  `is_mandatory = true` ;
- supprimer ce rappel échoue, mais supprimer le véhicule entier passe (le
  rappel part en cascade) ;
- avec deux comptes de test, le compte A ne lit ni n'insère rien sur un
  véhicule du compte B.

## Régénérer le typage TypeScript

`src/app/core/models/database.types.ts` est écrit à la main au format de la CLI.
Pour le régénérer après une migration :

```bash
supabase gen types typescript --project-id <project-id> > src/app/core/models/database.types.ts
```

Les types littéraux exportés à la main (`FuelType`, `ExpenseCategory`,
`RecurringExpenseCategory`, `MaintenanceType`) sont à reporter : les contraintes
`CHECK` ne sont pas des `ENUM` Postgres, la CLI les génère donc en `string`.
