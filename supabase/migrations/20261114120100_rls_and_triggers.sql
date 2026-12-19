-- MonGarage — Row Level Security et triggers
--
-- Chaque donnée est isolée par utilisateur en base, jamais seulement côté
-- client. `vehicles` filtre sur auth.uid(), les tables enfants passent par
-- leur véhicule parent.
--
-- Note : `auth.uid()` est systématiquement enveloppé dans un `SELECT`. Postgres
-- peut alors l'évaluer une seule fois par requête (initPlan) au lieu d'une fois
-- par ligne — recommandation de perf Supabase sur les policies.

-- ---------------------------------------------------------------------------
-- profiles — l'utilisateur ne voit que sa propre ligne
--
-- Pas de policy INSERT : la ligne est créée par le trigger handle_new_user,
-- en SECURITY DEFINER. Pas de policy DELETE : le profil suit auth.users.
-- ---------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user sees own profile"
  ON public.profiles FOR SELECT
  USING ((SELECT auth.uid()) = id);

CREATE POLICY "user updates own profile"
  ON public.profiles FOR UPDATE
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

-- ---------------------------------------------------------------------------
-- vehicles — accès direct via user_id
-- ---------------------------------------------------------------------------
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user sees own vehicles"
  ON public.vehicles FOR SELECT
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "user creates own vehicles"
  ON public.vehicles FOR INSERT
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "user updates own vehicles"
  ON public.vehicles FOR UPDATE
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "user deletes own vehicles"
  ON public.vehicles FOR DELETE
  USING ((SELECT auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Tables enfants — accès via le véhicule parent
--
-- USING filtre la lecture et la modification, WITH CHECK empêche d'insérer
-- une ligne rattachée au véhicule de quelqu'un d'autre. Les deux sont
-- indispensables : sans WITH CHECK, l'insertion n'est pas contrôlée.
-- ---------------------------------------------------------------------------
ALTER TABLE public.fuel_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user manages own fuel logs"
  ON public.fuel_logs FOR ALL
  USING (
    (SELECT auth.uid()) = (
      SELECT user_id FROM public.vehicles WHERE vehicles.id = fuel_logs.vehicle_id
    )
  )
  WITH CHECK (
    (SELECT auth.uid()) = (
      SELECT user_id FROM public.vehicles WHERE vehicles.id = fuel_logs.vehicle_id
    )
  );

ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user manages own expenses"
  ON public.expenses FOR ALL
  USING (
    (SELECT auth.uid()) = (
      SELECT user_id FROM public.vehicles WHERE vehicles.id = expenses.vehicle_id
    )
  )
  WITH CHECK (
    (SELECT auth.uid()) = (
      SELECT user_id FROM public.vehicles WHERE vehicles.id = expenses.vehicle_id
    )
  );

ALTER TABLE public.recurring_expenses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user manages own recurring expenses"
  ON public.recurring_expenses FOR ALL
  USING (
    (SELECT auth.uid()) = (
      SELECT user_id FROM public.vehicles WHERE vehicles.id = recurring_expenses.vehicle_id
    )
  )
  WITH CHECK (
    (SELECT auth.uid()) = (
      SELECT user_id FROM public.vehicles WHERE vehicles.id = recurring_expenses.vehicle_id
    )
  );

ALTER TABLE public.maintenance_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user manages own maintenance records"
  ON public.maintenance_records FOR ALL
  USING (
    (SELECT auth.uid()) = (
      SELECT user_id FROM public.vehicles WHERE vehicles.id = maintenance_records.vehicle_id
    )
  )
  WITH CHECK (
    (SELECT auth.uid()) = (
      SELECT user_id FROM public.vehicles WHERE vehicles.id = maintenance_records.vehicle_id
    )
  );

ALTER TABLE public.reminders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user manages own reminders"
  ON public.reminders FOR ALL
  USING (
    (SELECT auth.uid()) = (
      SELECT user_id FROM public.vehicles WHERE vehicles.id = reminders.vehicle_id
    )
  )
  WITH CHECK (
    (SELECT auth.uid()) = (
      SELECT user_id FROM public.vehicles WHERE vehicles.id = reminders.vehicle_id
    )
  );

-- ---------------------------------------------------------------------------
-- handle_new_user — crée la ligne profiles à l'inscription
--
-- Le username est lu dans les métadonnées d'inscription, pour que
-- signUp({ options: { data: { username } } }) suffise côté Angular.
--
-- SECURITY DEFINER : le trigger tourne sur auth.users et doit écrire dans
-- public.profiles avant que la session existe, donc hors RLS.
-- search_path vidé pour éviter tout détournement par un schéma utilisateur :
-- tout est qualifié explicitement.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, username)
  VALUES (NEW.id, NEW.raw_user_meta_data ->> 'username');
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ---------------------------------------------------------------------------
-- create_inspection_reminder — crée le rappel de contrôle technique
--
-- Échéance = dernier CT + 2 ans. Sans CT connu, on part de la date d'achat
-- + 4 ans (règle du véhicule neuf, approximée par la date d'achat).
--
-- SECURITY DEFINER : l'insertion dans reminders a lieu pendant l'INSERT du
-- véhicule, avant que la policy de reminders puisse retrouver le parent.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_inspection_reminder()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.reminders (vehicle_id, type, due_date, is_mandatory)
  VALUES (
    NEW.id,
    'inspection',
    CASE
      WHEN NEW.last_inspection_date IS NOT NULL
        THEN NEW.last_inspection_date + INTERVAL '2 years'
      ELSE COALESCE(NEW.purchase_date, CURRENT_DATE) + INTERVAL '4 years'
    END,
    TRUE
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_vehicle_created
  AFTER INSERT ON public.vehicles
  FOR EACH ROW
  EXECUTE FUNCTION public.create_inspection_reminder();

-- ---------------------------------------------------------------------------
-- prevent_mandatory_reminder_delete — garde-fou du CT
--
-- Le rappel obligatoire est protégé en base, pas seulement masqué dans l'UI.
-- Le test d'existence du véhicule laisse passer la suppression en cascade :
-- sans lui, supprimer un véhicule échouerait sur son propre rappel CT.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.prevent_mandatory_reminder_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF OLD.is_mandatory
     AND EXISTS (SELECT 1 FROM public.vehicles WHERE id = OLD.vehicle_id) THEN
    RAISE EXCEPTION 'Le rappel de contrôle technique ne peut pas être supprimé';
  END IF;
  RETURN OLD;
END;
$$;

CREATE TRIGGER before_reminder_delete
  BEFORE DELETE ON public.reminders
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_mandatory_reminder_delete();
