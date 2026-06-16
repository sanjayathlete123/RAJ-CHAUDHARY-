
CREATE TYPE public.app_role AS ENUM ('owner');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.is_owner()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'owner')
$$;

CREATE POLICY "Users can read own roles" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'owner') THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'owner');
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TABLE public.gym_settings (
  id int PRIMARY KEY DEFAULT 1,
  gym_name text NOT NULL DEFAULT 'THE FITNESS CONNECTION',
  logo_url text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT settings_singleton CHECK (id = 1)
);
GRANT SELECT ON public.gym_settings TO anon, authenticated;
GRANT UPDATE, INSERT ON public.gym_settings TO authenticated;
GRANT ALL ON public.gym_settings TO service_role;
ALTER TABLE public.gym_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read settings" ON public.gym_settings FOR SELECT USING (true);
CREATE POLICY "Owner can modify settings" ON public.gym_settings FOR ALL TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner());
INSERT INTO public.gym_settings (id) VALUES (1);
CREATE TRIGGER gym_settings_updated BEFORE UPDATE ON public.gym_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.membership_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  price numeric NOT NULL,
  duration_months int NOT NULL,
  is_couple boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.membership_plans TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.membership_plans TO authenticated;
GRANT ALL ON public.membership_plans TO service_role;
ALTER TABLE public.membership_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read plans" ON public.membership_plans FOR SELECT USING (true);
CREATE POLICY "Owner manages plans" ON public.membership_plans FOR ALL TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner());
CREATE TRIGGER plans_updated BEFORE UPDATE ON public.membership_plans FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.membership_plans (name, price, duration_months, is_couple, sort_order) VALUES
('Without Cardio', 1100, 1, false, 1),
('With Cardio', 1200, 1, false, 2),
('With Trainer', 3000, 1, false, 3),
('3 Months', 3300, 3, false, 4),
('6 Months', 6300, 6, false, 5),
('12 Months', 12000, 12, false, 6),
('Couples 1 Month', 2200, 1, true, 7),
('Couples 3 Months', 6300, 3, true, 8),
('Couples 6 Months', 11950, 6, true, 9),
('Couples 12 Months', 22800, 12, true, 10);

CREATE SEQUENCE public.member_id_seq START 1;

CREATE OR REPLACE FUNCTION public.generate_member_id()
RETURNS text LANGUAGE sql AS $$
  SELECT 'TFC' || LPAD(nextval('public.member_id_seq')::text, 4, '0')
$$;

CREATE TABLE public.members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id text NOT NULL UNIQUE DEFAULT public.generate_member_id(),
  full_name text NOT NULL,
  mobile text NOT NULL,
  gender text,
  age int,
  address text,
  emergency_contact text,
  photo_url text,
  notes text,
  plan_id uuid REFERENCES public.membership_plans(id),
  plan_name text NOT NULL,
  fee numeric NOT NULL,
  duration_months int NOT NULL DEFAULT 1,
  join_date date NOT NULL DEFAULT CURRENT_DATE,
  valid_till date NOT NULL,
  payment_received boolean NOT NULL DEFAULT true,
  is_existing boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.members TO authenticated;
GRANT ALL ON public.members TO service_role;
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner manages members" ON public.members FOR ALL TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner());
CREATE TRIGGER members_updated BEFORE UPDATE ON public.members FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX idx_members_mobile ON public.members(mobile);
CREATE INDEX idx_members_valid_till ON public.members(valid_till);

CREATE TABLE public.registration_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  mobile text NOT NULL,
  gender text NOT NULL,
  age int,
  address text,
  emergency_contact text,
  photo_url text,
  notes text,
  plan_id uuid REFERENCES public.membership_plans(id),
  plan_name text NOT NULL,
  requested_fee numeric NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz
);
GRANT INSERT ON public.registration_requests TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.registration_requests TO authenticated;
GRANT ALL ON public.registration_requests TO service_role;
ALTER TABLE public.registration_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can submit registration" ON public.registration_requests FOR INSERT WITH CHECK (true);
CREATE POLICY "Owner reads requests" ON public.registration_requests FOR SELECT TO authenticated USING (public.is_owner());
CREATE POLICY "Owner updates requests" ON public.registration_requests FOR UPDATE TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner());
CREATE POLICY "Owner deletes requests" ON public.registration_requests FOR DELETE TO authenticated USING (public.is_owner());

CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  amount numeric NOT NULL,
  months_added int NOT NULL DEFAULT 1,
  payment_date date NOT NULL DEFAULT CURRENT_DATE,
  previous_valid_till date,
  new_valid_till date NOT NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner manages payments" ON public.payments FOR ALL TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner());
CREATE INDEX idx_payments_member ON public.payments(member_id);
CREATE INDEX idx_payments_date ON public.payments(payment_date);
