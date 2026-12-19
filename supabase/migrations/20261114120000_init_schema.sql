-- MonGarage — schéma initial
--
-- Les 7 tables du domaine, leurs index et la vue de kilométrage courant.
-- Les policies RLS et les triggers sont dans la migration suivante.
--
-- Source de vérité : page Notion « 🏗️ Architecture & Schémas ».

-- ---------------------------------------------------------------------------
-- profiles — miroir de auth.users, alimenté par le trigger handle_new_user
-- ---------------------------------------------------------------------------
CREATE TABLE public.profiles (
  id         UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  username   TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- vehicles — le garage de l'utilisateur
-- ---------------------------------------------------------------------------
CREATE TABLE public.vehicles (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  make                 TEXT NOT NULL, -- marque
  model                TEXT NOT NULL, -- modèle
  license_plate        TEXT,          -- immatriculation
  fuel_type            TEXT NOT NULL DEFAULT 'gasoline'
                         CHECK (fuel_type IN ('gasoline', 'diesel')),
  purchase_date        DATE,
  purchase_price       NUMERIC(10, 2) CHECK (purchase_price >= 0),
  purchase_km          INT NOT NULL DEFAULT 0 CHECK (purchase_km >= 0),
  last_inspection_date DATE,          -- dernier CT, base du calcul du prochain
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_vehicles_user ON public.vehicles (user_id);

-- ---------------------------------------------------------------------------
-- fuel_logs — les pleins, complets ou partiels
-- ---------------------------------------------------------------------------
CREATE TABLE public.fuel_logs (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id   UUID NOT NULL REFERENCES public.vehicles (id) ON DELETE CASCADE,
  date         DATE NOT NULL,
  km           INT NOT NULL CHECK (km >= 0),
  liters       NUMERIC(6, 2) NOT NULL CHECK (liters > 0),
  total_price  NUMERIC(8, 2) NOT NULL CHECK (total_price >= 0),
  is_full_tank BOOLEAN NOT NULL DEFAULT TRUE, -- FALSE = plein partiel
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Les séries de conso sont toujours lues triées par km pour un véhicule.
CREATE INDEX idx_fuel_logs_vehicle_km ON public.fuel_logs (vehicle_id, km);

-- ---------------------------------------------------------------------------
-- expenses — dépenses ponctuelles
-- ---------------------------------------------------------------------------
CREATE TABLE public.expenses (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id  UUID NOT NULL REFERENCES public.vehicles (id) ON DELETE CASCADE,
  date        DATE NOT NULL,
  category    TEXT NOT NULL
                CHECK (category IN ('garage', 'insurance', 'tires', 'parking', 'other')),
  amount      NUMERIC(8, 2) NOT NULL CHECK (amount >= 0),
  description TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_expenses_vehicle_date ON public.expenses (vehicle_id, date);

-- ---------------------------------------------------------------------------
-- recurring_expenses — dépenses mensuelles (assurance, crédit, parking...)
--
-- On stocke un montant mensuel et une période, pas une ligne par mois :
-- les occurrences sont matérialisées à la volée côté service.
-- ---------------------------------------------------------------------------
CREATE TABLE public.recurring_expenses (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id     UUID NOT NULL REFERENCES public.vehicles (id) ON DELETE CASCADE,
  category       TEXT NOT NULL
                   CHECK (category IN ('insurance', 'loan', 'parking', 'other')),
  monthly_amount NUMERIC(8, 2) NOT NULL CHECK (monthly_amount >= 0),
  start_date     DATE NOT NULL,
  end_date       DATE, -- NULL = toujours active
  description    TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT recurring_expense_valid_period
    CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE INDEX idx_recurring_expenses_vehicle ON public.recurring_expenses (vehicle_id);

-- ---------------------------------------------------------------------------
-- maintenance_records — carnet d'entretien, interventions passées
-- ---------------------------------------------------------------------------
CREATE TABLE public.maintenance_records (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID NOT NULL REFERENCES public.vehicles (id) ON DELETE CASCADE,
  type       TEXT NOT NULL
               CHECK (type IN ('oil_change', 'inspection', 'tires',
                               'brakes', 'timing_belt', 'service', 'other')),
  date       DATE NOT NULL,
  km         INT CHECK (km >= 0),
  amount     NUMERIC(8, 2) CHECK (amount >= 0),
  notes      TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_maintenance_vehicle_date
  ON public.maintenance_records (vehicle_id, date DESC);

-- ---------------------------------------------------------------------------
-- reminders — échéances futures, saisies à la main
--
-- Volontairement découplées de maintenance_records : aucun calcul automatique
-- à partir de l'historique, les intervalles varient trop selon les véhicules.
-- Seule exception, le contrôle technique (is_mandatory = TRUE), dont l'échéance
-- se déduit de vehicles.last_inspection_date.
-- ---------------------------------------------------------------------------
CREATE TABLE public.reminders (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id   UUID NOT NULL REFERENCES public.vehicles (id) ON DELETE CASCADE,
  type         TEXT NOT NULL
                 CHECK (type IN ('oil_change', 'inspection', 'tires',
                                 'brakes', 'timing_belt', 'service', 'other')),
  due_km       INT CHECK (due_km >= 0), -- au moins un des deux renseigné
  due_date     DATE,
  notes        TEXT,
  is_done      BOOLEAN NOT NULL DEFAULT FALSE,
  is_mandatory BOOLEAN NOT NULL DEFAULT FALSE, -- TRUE pour le CT : non supprimable
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT reminder_has_due
    CHECK (due_km IS NOT NULL OR due_date IS NOT NULL)
);

CREATE INDEX idx_reminders_vehicle_open
  ON public.reminders (vehicle_id) WHERE NOT is_done;

-- Un seul rappel obligatoire par véhicule et par type (le CT).
CREATE UNIQUE INDEX idx_reminders_mandatory_unique
  ON public.reminders (vehicle_id, type) WHERE is_mandatory;

-- ---------------------------------------------------------------------------
-- vehicle_current_km — kilométrage courant, jamais stocké
--
-- Déduit de la dernière saisie connue (plein ou entretien), sinon du km
-- d'achat. Évite une colonne à tenir à jour à chaque insertion.
--
-- security_invoker : la vue s'exécute avec les droits de l'appelant, donc les
-- policies RLS de vehicles / fuel_logs / maintenance_records s'appliquent.
-- Sans ça, une vue appartient à son créateur et contourne RLS — elle
-- exposerait le kilométrage de tous les véhicules de tous les utilisateurs.
-- ---------------------------------------------------------------------------
CREATE VIEW public.vehicle_current_km
WITH (security_invoker = TRUE) AS
SELECT
  v.id AS vehicle_id,
  GREATEST(
    v.purchase_km,
    COALESCE((SELECT MAX(km) FROM public.fuel_logs WHERE vehicle_id = v.id), 0),
    COALESCE((SELECT MAX(km) FROM public.maintenance_records WHERE vehicle_id = v.id), 0)
  ) AS current_km
FROM public.vehicles v;
