CREATE TABLE public.budget_savings_goals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid(),
 name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 80),
 target numeric(14,2) NOT NULL CHECK (target > 0),
 saved numeric(14,2) NOT NULL DEFAULT 0 CHECK (saved >= 0),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.budget_savings_goals TO authenticated;
GRANT ALL ON public.budget_savings_goals TO service_role;
ALTER TABLE public.budget_savings_goals ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_savings_goals ON public.budget_savings_goals FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE INDEX budget_savings_goals_user_idx ON public.budget_savings_goals(user_id);
CREATE OR REPLACE FUNCTION public.add_budget_actual(_base_id uuid, _month integer, _year integer, _amount numeric)
RETURNS SETOF public.budget_items LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE b public.budget_items; r public.budget_items;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
 IF _month NOT BETWEEN 1 AND 12 OR _month IS NULL OR _year IS NULL OR _amount IS NULL OR _amount <= 0 OR _amount > 999999999999 THEN RAISE EXCEPTION 'Invalid amount or period'; END IF;
 SELECT * INTO b FROM public.budget_items WHERE id = _base_id AND user_id = auth.uid() AND month IS NULL AND section = 'variable';
 IF b.id IS NULL THEN RAISE EXCEPTION 'Private variable budget row required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text || b.section || lower(trim(b.label)) || _year::text || ':' || _month::text, 0));
 SELECT * INTO r FROM public.budget_items WHERE user_id = auth.uid() AND section = b.section AND lower(trim(label)) = lower(trim(b.label)) AND month = _month AND year = _year ORDER BY created_at LIMIT 1 FOR UPDATE;
 IF r.id IS NULL THEN
   INSERT INTO public.budget_items(user_id,section,label,amount,position,month,year,actual) VALUES(auth.uid(),b.section,b.label,b.amount,b.position,_month,_year,_amount) RETURNING * INTO r;
 ELSE
   UPDATE public.budget_items SET actual = coalesce(actual,0) + _amount WHERE id = r.id RETURNING * INTO r;
 END IF;
 RETURN NEXT r;
END;
$$;
REVOKE ALL ON FUNCTION public.add_budget_actual(uuid,integer,integer,numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_budget_actual(uuid,integer,integer,numeric) TO authenticated;