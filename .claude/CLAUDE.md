<!-- prettier-ignore -->
@~/Desktop/Code/memory/stack/angular.md
@~/Desktop/Code/memory/stack/supabase.md
@~/Desktop/Code/memory/stack/design.md

<!-- Ne retire pas le `prettier-ignore` ci-dessus : en Markdown GFM un `~` isolé ouvre un barré,
     donc Prettier (lancé par le hook pre-commit) réécrit `@~/…` en `@~~/…` et casse les imports. -->

Les conventions Angular, Supabase et design viennent des fichiers importés ci-dessus — source de
vérité : `~/Desktop/Code/memory`. Ne les recopie pas ici, et si l'une te paraît fausse, corrige-la
là-bas. Ce fichier ne contient que ce qui est propre à MonGarage.

# MonGarage

Web app de suivi automobile : un tracker **gratuit** pour gérer son garage, suivre la consommation de carburant, les dépenses et l'entretien de ses véhicules. Alternative aux apps mobiles existantes (Fuelio, Drivvo), presque toutes payantes ou bridées en version gratuite.

- **Mobile first** : la saisie se fait le plus souvent sur le téléphone, debout à la pompe ou au comptoir du garage. Chaque écran est pensé d'abord pour un petit écran, puis élargi vers le desktop.
- **PWA** : pas d'App Store. L'app s'installe depuis Safari via « Ajouter à l'écran d'accueil », tourne en plein écran et fonctionne hors ligne via le Service Worker Angular. Le développement reste du Angular classique, la PWA est une couche ajoutée au déploiement.
- **Connexion obligatoire** : aucun accès sans compte, toutes les routes hors `/login` et `/register` sont protégées par un guard.

## Stack

| Couche        | Technologie                                   |
| ------------- | --------------------------------------------- |
| Frontend      | Angular 22 (standalone, signals), SCSS        |
| Backend / BDD | Supabase (PostgreSQL + Auth + RLS)            |
| PWA           | `@angular/pwa` (Service Worker)               |
| Tests         | Vitest (`ng test`), setup `src/test-setup.ts` |
| Graphiques    | Chart.js / ng2-charts — **V2 uniquement**     |
| Hébergement   | Vercel ou Netlify                             |

Commandes : `npm start` (dev), `npm run build`, `npm test`, `npm run lint`, `npm run lint:styles`, `npm run format`.

Alias de chemins déclarés dans `tsconfig.json` : `@core/*`, `@features/*`, `@shared/*`, `@env`. Tout import qui franchit une couche passe par eux ; le relatif est réservé aux fichiers du même dossier de composant.

## Structure

```
src/app/
├── core/
│   ├── services/     supabase, auth, vehicle, vehicle-mileage, fuel-log,
│   │                 expense, maintenance, reminder, stats (V2)
│   ├── guards/       auth.guard.ts
│   ├── constants/    noms de tables et messages d'erreur, par domaine
│   ├── mocks/        doubles des specs — auth, supabase
│   └── models/       vehicle, fuel-log, expense, recurring-expense,
│                     maintenance, reminder, profile, et les erreurs de
│                     domaine (`vehicle-failure.ts`)
├── features/
│   ├── auth/         login, register
│   ├── dashboard/    reminders-banner (« À surveiller »), vehicle-card
│   ├── garage/       garage-list, vehicle-detail, et les bottom sheets :
│   │                 vehicle-form, fuel-log, expense, recurring-expense,
│   │                 maintenance, reminder
│   └── stats/        V2 — km-chart, conso-chart, cost-breakdown-chart
└── shared/
    ├── components/   shell (coquille + NAV_ITEMS), navbar, bottom-nav,
    │                 badge, conso-gauge (CSS), bottom-sheet, skeleton
    └── pipes/        consoUnit, costPerKm, timeAgo
```

`shell` est la coquille des pages protégées : navbar en haut, `<main>` au milieu, barre d'onglets
en bas. C'est elle qui porte la définition de la navigation (`NAV_ITEMS`, dans ses `constants/`),
consommée par `navbar` et `bottom-nav` — un libellé long pour la navbar, un court pour les onglets.

## Routes

```
/login             publique
/register          publique
/                  Dashboard        protégée
/garage            GarageList       protégée
/garage/:id        VehicleDetail    protégée
/garage/:id/stats  Stats            protégée — V2
```

Toutes les routes protégées sont **enfants d'une route parente** qui monte `Shell` et porte
`canActivate: [authGuard]` : le guard ne s'écrit qu'une fois, la coquille n'est montée qu'une fois,
et `/login` — qui reste à la racine — s'affiche nu, sans navbar ni barre d'onglets. Aucune
condition sur la session dans un template.

`auth.guard.ts` redirige vers `/login` en l'absence de session Supabase, en passant la page
demandée en `redirectTo`.

## Thème

Direction visuelle : **garage vintage / Americana** — plaque émaillée vieillie, enseigne de station-service d'époque, chaleureux, avec des chiffres qui restent lisibles.

| Fichier                        | Contenu                                                                                                              |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `src/styles/_variables.scss`   | tokens : couleurs, typo, formes, espacements, ombres, z-index, durées                                                |
| `src/styles/_breakpoints.scss` | `$bp-tablet`/`$bp-desktop` + mixins `tablet`, `desktop`, `from($w)`                                                  |
| `src/styles/_mixins.scss`      | motifs : `card`, `badge`, `alert`, `accent-bar`, `focus-ring`, `tap-target`, `bottom-sheet`, `safe-area-top/-bottom` |
| `src/styles/_reset.scss`       | reset, base document, focus visible, `prefers-reduced-motion`                                                        |
| `src/styles/_typography.scss`  | titres, chiffres en `tabular-nums`, utilitaires `u-*`                                                                |
| `src/styles/_fonts.scss`       | `@font-face` locaux des `.woff2` de `public/fonts/`, avec leurs `unicode-range`                                      |

- Palette : fond ivoire `$color-bg` `#f4e9d8`, cards `$color-bg-card` `#efe1c9`, vert atelier `$color-primary` `#2b3d2f`, rouille `$color-accent` `#c1502e`, chrome `$color-chrome` `#8a8d91`. Texte `#2a2420` / `#5c5246` / `#6d6456`. Statuts : `$color-status-ok` `#4f6f45`, `-soon` `#b1492a`, `-overdue` `#8c2f20`.
- **Rouille : deux tokens.** `$color-accent` `#c1502e` pour les surfaces, liserés et l'anneau de focus (3,93:1, au-dessus du seuil de 3:1) ; `$color-accent-text` `#9c3f23` dès que le rouille est **écrit** — assombri pour tenir 4,5:1 jusque sur le fond d'alerte, le plus sombre où il peut atterrir. `$color-text-muted` et `$color-status-soon` sont assombris pour la même raison.
- Typo : `$font-display` (Bebas Neue) pour le logo et les titres de page, avec `letter-spacing` large — c'est ce qui donne le rendu enseigne. `$font-sans` (Inter) partout ailleurs, corps à 13px. Les chiffres clés passent par le mixin `numeric` (`tabular-nums`).
- Les couleurs d'accent de véhicule viennent de `core/utils/vehicle-colors.ts` (`getVehicleColor(index)`) et se posent en custom property `--vehicle-accent`, consommée par le mixin `accent-bar`.
- Sur fond vert atelier, utiliser `focus-ring($on-dark: true)` : le rouille n'y tient pas le ratio de 3:1. Le texte y a aussi ses deux tokens : `$color-text-on-primary` (ivoire plein, 9,56:1) et `$color-text-on-primary-muted` (ivoire à 62%, 4,81:1) pour les liens de navigation inactifs — le 55% des maquettes n'y était qu'à 4,15:1.
- `$color-bg-avatar` est le rouille assombri posé **en fond** de l'avatar de la navbar, les initiales étant écrites en ivoire dessus. Même valeur que `$color-accent-text`, rôle différent : le rouille de marque n'y tiendrait que 3,89:1.
- `viewport-fit=cover` dans `index.html` est indispensable pour que `env(safe-area-inset-bottom)` remonte sous la barre d'onglets, et `env(safe-area-inset-top)` sous la navbar en PWA installée.
- **Source de vérité** : page Notion « 🎨 Design & tokens » du projet MonGarage. Circuit : maquette Claude Design → page Notion → `_variables.scss`. Jamais l'inverse.

### À backporter dans la page Notion

Les justifications de contraste restent en commentaire dans `_variables.scss`, à côté du token qu'elles expliquent. Les écarts avec la page Notion, eux, se suivent ici.

| Token                          | Écart                                                             |
| ------------------------------ | ----------------------------------------------------------------- |
| `$color-bg-input`              | nouveau — fond des champs, `#fffdf8`                              |
| `$color-primary-hover`         | nouveau — hover du bouton principal, `#22301f`                    |
| `$font-size-hero` / `-lg`      | nouveau — logo de l'écran de connexion, 56 / 68px                 |
| `$letter-spacing-wide`         | nouveau — labels en capitales et boutons, 0.14em                  |
| `$radius-input`                | 8px → 10px, les maquettes alignent champs et cards                |
| `$bottom-nav-height`           | nouveau — barre d'onglets, 74px                                   |
| `$color-text-on-primary-muted` | nouveau — ivoire à 62% sur le vert, 55% aux maquettes (4,15:1)    |
| `$color-bg-avatar`             | nouveau — rouille assombri sous les initiales de l'avatar         |
| `$color-border-control`        | nouveau — `#6b6e72`, le chrome ne se détache pas assez d'un champ |
| `$color-text-muted`            | `#8a7f6e` → `#6d6456` (3,28:1 → 4,85:1)                           |
| `$color-status-soon`           | `#c1502e` → `#b1492a` (3,93:1 → 4,54:1)                           |
| `$color-accent-text`           | `#b1492a` → `#9c3f23` (3,80:1 sur alerte → 4,66:1)                |

Les cinq premières lignes viennent des maquettes « M1 / 01 · Connexion », qui tranchent sur le cadrage initial — la page Notion le dit elle-même : en cas d'écart, les maquettes gagnent. Les quatre dernières, plus `$color-border-control`, sont des corrections de contraste calculées sur le composant réel.

## Responsive

`$bp-tablet: 768px` (navbar horizontale, grille 2 colonnes), `$bp-desktop: 1200px` (grille 3 colonnes, graphiques détaillés).

- Sous 768px : `BottomNav` (barre d'onglets fixe en bas : Bord / Garage, plus Stats en V2), formulaires en **bottom sheet** (jamais en modal centrée), cards véhicule en une colonne, FAB « Ajouter un plein ».
- Au-dessus : `Navbar` horizontale (les liens apparaissent à côté du logo, les onglets disparaissent), grille 2-3 colonnes, formulaires en modal centrée.
- **La bascule est une media query, jamais une détection JS** : les deux composants de navigation sont toujours dans le DOM, c'est le CSS qui en masque un. Rien ne mesure la largeur de la fenêtre en TypeScript.
- Champs numériques avec `inputmode="decimal"`.
- Graphiques simplifiés sur petit écran (moins de points, légende sous le graphe).

## Règles métier

### Carburant & consommation

- Un plein est **complet** (`is_full_tank = TRUE`) ou **partiel**. La distinction est indispensable au calcul.
- La conso ne se calcule **qu'entre deux pleins complets consécutifs** : distance = différence de km, litres = somme de **tous** les pleins de l'intervalle (partiels inclus), résultat en L/100km.
- `getConsumptionSeries()` (dans `fuel-log.service.ts`) alimente la conso moyenne et la **jauge CSS** affichée sur la fiche véhicule et les cards du garage. La jauge est une barre de progression colorée selon un seuil de référence — **pas de librairie de graphiques en V1**.

### Dépenses

- Dépenses ponctuelles : `expenses`, catégorisées.
- Dépenses récurrentes mensuelles (assurance, crédit, parking...) : on stocke **un montant mensuel et une période**, pas une ligne par mois. Le cumul est calculé à la volée depuis `start_date` jusqu'à `end_date` (ou aujourd'hui si `NULL`).
- `expandToMonthly()` matérialise les occurrences pour les agréger au même format que les dépenses ponctuelles.
- **Coût total d'un véhicule** = pleins (`fuel_logs.total_price`) + dépenses ponctuelles (`expenses.amount`) + occurrences des dépenses récurrentes. Les montants d'`maintenance_records.amount` sont déjà saisis comme dépenses, **ils ne sont pas recomptés**.

### Entretien & rappels

Quatre types d'ajout dans l'app : un **plein**, une **dépense**, un **entretien** ou un **rappel**.

- **Entretien** (`maintenance_records`) = une intervention **passée** (vidange, CT, pneus, freins, courroie...) avec date, km et montant. C'est le carnet d'entretien.
- **Rappel** (`reminders`) = une échéance **future**, **saisie à la main** par l'utilisateur, en km et/ou en date.
- Les rappels ne sont **jamais calculés automatiquement** à partir de l'historique : les intervalles varient trop selon le modèle, la motorisation, les préconisations constructeur et l'usage. L'utilisateur reste maître de ses échéances.
- Section « À surveiller » du dashboard : rappels non terminés, statut `ok` / `due_soon` / `overdue` obtenu en comparant l'échéance au km actuel et à la date du jour (`KM_THRESHOLD = 1000`, `DAYS_THRESHOLD = 30`). Le statut le plus urgent l'emporte, tri du plus urgent au moins urgent, les `ok` sont masqués.

### Contrôle technique (cas particulier)

- Seul entretien **obligatoire** : le rappel `type = 'inspection'`, `is_mandatory = TRUE` est créé **par trigger** à l'ajout du véhicule et **ne peut pas être supprimé** (garde-fou en base, pas seulement masqué dans l'UI).
- Son échéance n'est **jamais** saisie à la main : elle se déduit de `vehicles.last_inspection_date` + 2 ans (véhicule particulier). Sans CT précédent, on part de la date d'achat + 4 ans (règle du véhicule neuf).
- Quand le CT est marqué comme fait : on enregistre l'intervention dans `maintenance_records`, on met à jour `last_inspection_date`, et on **décale** l'échéance de 2 ans. `is_done` reste `false` — le rappel ne disparaît jamais.
- Côté UI, un rappel `isMandatory` n'expose pas d'action de suppression et son type n'est pas modifiable.

### Kilométrage courant

Le km actuel d'un véhicule **n'est pas stocké**. Il se déduit via la vue `vehicle_current_km` : `GREATEST(purchase_km, MAX(fuel_logs.km), MAX(maintenance_records.km))`. Ne pas ajouter de colonne à tenir à jour à chaque insertion.

## Base de données

| Table                 | Colonnes clés                                                                                                                                             |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `profiles`            | `id` (FK `auth.users`), `username`, `created_at`                                                                                                          |
| `vehicles`            | `user_id`, `make`, `model`, `license_plate`, `fuel_type` (`gasoline`\|`diesel`), `purchase_date`, `purchase_price`, `purchase_km`, `last_inspection_date` |
| `fuel_logs`           | `vehicle_id`, `date`, `km`, `liters`, `total_price`, `is_full_tank`                                                                                       |
| `expenses`            | `vehicle_id`, `date`, `category` (`garage`\|`insurance`\|`tires`\|`parking`\|`other`), `amount`, `description`                                            |
| `recurring_expenses`  | `vehicle_id`, `category` (`insurance`\|`loan`\|`parking`\|`other`), `monthly_amount`, `start_date`, `end_date` (NULL = active), `description`             |
| `maintenance_records` | `vehicle_id`, `type`, `date`, `km`, `amount`, `notes`                                                                                                     |
| `reminders`           | `vehicle_id`, `type`, `due_km`, `due_date`, `notes`, `is_done`, `is_mandatory`                                                                            |

- `type` d'entretien/rappel : `oil_change` \| `inspection` \| `tires` \| `brakes` \| `timing_belt` \| `service` \| `other`.
- Toutes les tables enfants cascadent sur `vehicles(id) ON DELETE CASCADE`.
- Contraintes à respecter côté formulaires : montants et km `>= 0`, `liters > 0`, `end_date >= start_date`, un rappel a **au moins** `due_km` ou `due_date`.
- Triggers : `handle_new_user` (crée la ligne `profiles`), `create_inspection_reminder` (crée le rappel CT), `prevent_mandatory_reminder_delete` (bloque la suppression du CT hors cascade véhicule).
- Migrations dans `supabase/migrations/`, contrôle d'après-coup avec `supabase/verify_setup.sql`. `database.types.ts` est encore écrit à la main : voir les écarts ci-dessous.

## Périmètre V1 / V2

**V1** : auth, garage multi-véhicules, pleins + calcul de conso, dépenses ponctuelles et récurrentes, entretien, rappels, dashboard « À surveiller ». Les indicateurs (km actuel, conso moyenne, coût total, jauge de conso) sont rendus en **HTML/CSS simple**.

**V2** : page Statistiques dédiée avec Chart.js — évolution du kilométrage, coût au kilomètre, répartition des dépenses par catégorie, comparaison entre véhicules. Ne pas installer de librairie de graphiques avant.

Les maquettes sont faites et itérées dans **Claude Design** (projet MonGarage), en version mobile d'abord.

## Écarts avec la mémoire

Le repo a été réaligné sur la mémoire le 2026-12-14 : nommage des composants, langue des
commentaires et des specs, alias de chemins, `public` explicite, mocks dans `core/mocks/`,
migrations suivies par Git, polices auto-hébergées. Il ne reste que ceci :

- **La CLI Supabase n'est pas installée**, donc `core/models/database.types.ts` est écrit à la
  main, au format que `supabase gen types typescript` produirait. Les migrations de
  `supabase/migrations/` sont versionnées mais n'ont jamais été rejouées par la CLI — elles ont été
  appliquées à la main dans le SQL Editor.
- **Les écarts de tokens ne sont pas encore reportés dans Notion** : la liste est plus haut, dans
  la section Thème.
- `src/main.ts` garde son `console.error` de bootstrap, donc un warning `no-console` au lint.
  C'est le gestionnaire d'erreur du scaffolding Angular, dans une vraie branche d'échec.
- Les `.woff2` de `public/fonts/` sont redistribués sans le texte de la licence SIL OFL 1.1 qui les
  accompagne — voir le README du dossier.

### Trois règles qui priment sur la mémoire

- **Les formulaires s'ouvrent dans `shared/components/bottom-sheet`**, bâtie sur le `<dialog>`
  natif : piège à focus, Échap et voile viennent du navigateur plutôt que d'un panneau fait main.
  La fermeture au clic extérieur passe par `closedby="any"`, ignoré sans dommage par un Safari
  trop ancien. jsdom n'implémentant pas `<dialog>`, `src/test-setup.ts` bouche le trou pour les
  specs — déclaré dans `angular.json` (`setupFiles`) et dans `tsconfig.spec.json`.

- **Les mocks sont hors de la compilation de l'app** : `tsconfig.app.json` exclut `*.mock.ts` et
  `tsconfig.spec.json` les inclut, pour que `core/mocks/` puisse utiliser `vi` sans partir dans le
  bundle.
- **Les commentaires de template sont interdits** (règle de la mémoire) : quand une subtilité doit
  être expliquée, elle l'est dans le `.ts` ou le `.scss` du composant, jamais dans le `.html`.
