ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar text NOT NULL DEFAULT '';

CREATE OR REPLACE FUNCTION public.set_avatar(_avatar text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Ej inloggad'; END IF;
  IF coalesce(_avatar,'') NOT IN ('', 'grafit','sand','skog','fjord','midnatt') THEN RAISE EXCEPTION 'Ogiltig avatar'; END IF;
  INSERT INTO profiles (id, avatar, updated_at) VALUES (auth.uid(), coalesce(_avatar,''), now())
    ON CONFLICT (id) DO UPDATE SET avatar = excluded.avatar, updated_at = now();
END $$;
REVOKE EXECUTE ON FUNCTION public.set_avatar(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.set_avatar(text) TO authenticated;

DROP FUNCTION IF EXISTS public.get_team(uuid);
CREATE FUNCTION public.get_team(_ws uuid)
 RETURNS TABLE(key text, name text, email text, role text, title text, avatar text)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE _priv boolean;
BEGIN
  IF public.ws_role(_ws) IS NULL AND NOT public.has_role(auth.uid(), 'admin') THEN RETURN; END IF;
  _priv := public.ws_role(_ws) = 'owner' OR public.has_role(auth.uid(), 'admin');
  RETURN QUERY
    SELECT w.owner_id::text, w.owner_name, CASE WHEN _priv OR w.owner_id = auth.uid() THEN w.owner_email ELSE '' END, 'owner'::text, w.owner_title,
      coalesce((SELECT p.avatar FROM profiles p WHERE p.id = w.owner_id), '')
      FROM workspaces w WHERE w.id = _ws
    UNION ALL
    SELECT m.id::text, m.name,
      CASE WHEN _priv OR lower(m.email) = lower(coalesce(auth.jwt()->>'email','')) THEN m.email ELSE '' END,
      m.role, m.title,
      coalesce((SELECT p.avatar FROM auth.users u JOIN profiles p ON p.id = u.id WHERE lower(u.email) = lower(m.email) LIMIT 1), '')
      FROM workspace_members m WHERE m.workspace_id = _ws;
END $$;
REVOKE EXECUTE ON FUNCTION public.get_team(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_team(uuid) TO authenticated;

-- copy existing private avatar choices into profiles
INSERT INTO public.profiles (id, avatar)
  SELECT id, raw_user_meta_data->>'avatar' FROM auth.users
  WHERE coalesce(raw_user_meta_data->>'avatar','') IN ('grafit','sand','skog','fjord','midnatt')
ON CONFLICT (id) DO UPDATE SET avatar = excluded.avatar;