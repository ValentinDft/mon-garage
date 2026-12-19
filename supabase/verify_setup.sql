-- MonGarage — vérification du schéma après migration
--
-- Script en lecture seule : il n'interroge que les catalogues Postgres, il ne
-- touche à aucune donnée. À rejouer après chaque migration.
--
-- À coller dans le SQL Editor de Supabase. Les 8 lignes doivent être à ✅.
--
-- Ce script contrôle la *structure* (RLS activée, policies et triggers en
-- place). L'isolation réelle entre deux comptes se vérifie à l'usage, une fois
-- l'écran d'inscription en place (MG-7) : créer deux comptes et confirmer que
-- le garage de l'un est invisible depuis l'autre.

WITH expected_tables (table_name) AS (
  VALUES ('profiles'), ('vehicles'), ('fuel_logs'), ('expenses'),
         ('recurring_expenses'), ('maintenance_records'), ('reminders')
),

checks (verification, attendu, obtenu) AS (
  -- Les 7 tables du domaine existent
  SELECT
    'Tables du domaine créées',
    '7',
    count(*)::TEXT
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  JOIN expected_tables e ON e.table_name = c.relname
  WHERE n.nspname = 'public' AND c.relkind = 'r'

  UNION ALL

  -- ... et RLS est activée sur chacune
  SELECT
    'RLS activée sur les 7 tables',
    '7',
    count(*)::TEXT
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  JOIN expected_tables e ON e.table_name = c.relname
  WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relrowsecurity

  UNION ALL

  -- profiles 2 + vehicles 4 + 5 tables enfants = 11
  SELECT
    'Policies RLS',
    '11',
    count(*)::TEXT
  FROM pg_policies
  WHERE schemaname = 'public'

  UNION ALL

  -- Chaque policy de table enfant doit porter USING *et* WITH CHECK
  SELECT
    'Policies enfants avec USING et WITH CHECK',
    '5',
    count(*)::TEXT
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename IN ('fuel_logs', 'expenses', 'recurring_expenses',
                      'maintenance_records', 'reminders')
    AND qual IS NOT NULL
    AND with_check IS NOT NULL

  UNION ALL

  SELECT
    'Triggers du domaine',
    '3',
    count(*)::TEXT
  FROM pg_trigger
  WHERE NOT tgisinternal
    AND tgname IN ('on_auth_user_created', 'on_vehicle_created', 'before_reminder_delete')

  UNION ALL

  -- Sans security_invoker, la vue contourne RLS et expose le kilométrage
  -- de tous les véhicules de tous les utilisateurs.
  SELECT
    'Vue vehicle_current_km en security_invoker',
    'true',
    coalesce(
      (SELECT 'true'
       FROM pg_class
       WHERE relname = 'vehicle_current_km'
         AND reloptions @> ARRAY['security_invoker=true']),
      'false'
    )

  UNION ALL

  SELECT
    'Fonctions avec search_path verrouillé',
    '3',
    count(*)::TEXT
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname IN ('handle_new_user', 'create_inspection_reminder',
                      'prevent_mandatory_reminder_delete')
    AND EXISTS (
      SELECT 1 FROM unnest(p.proconfig) AS cfg WHERE cfg LIKE 'search_path=%'
    )

  UNION ALL

  -- Un seul rappel obligatoire par véhicule et par type
  SELECT
    'Index unique du rappel obligatoire',
    '1',
    count(*)::TEXT
  FROM pg_indexes
  WHERE schemaname = 'public' AND indexname = 'idx_reminders_mandatory_unique'
)

SELECT
  verification,
  attendu,
  obtenu,
  CASE WHEN attendu = obtenu THEN '✅' ELSE '❌' END AS statut
FROM checks;
