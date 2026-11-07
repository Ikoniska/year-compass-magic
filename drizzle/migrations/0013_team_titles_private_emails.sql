ALTER TABLE public.workspace_members ADD COLUMN IF NOT EXISTS title text NOT NULL DEFAULT '';
ALTER TABLE public.workspaces ADD COLUMN IF NOT EXISTS owner_title text NOT NULL DEFAULT '';

-- Team list: names, roles and owner-set titles for every member; e-mail only for owner/admin.
CREATE OR REPLACE FUNCTION public.get_team(_ws uuid)
RETURNS TABLE(key text, name text, email text, role text, title text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _priv boolean;
BEGIN
  IF public.ws_role(_ws) IS NULL AND NOT public.has_role(auth.uid(), 'admin') THEN RETURN; END IF;
  _priv := public.ws_role(_ws) = 'owner' OR public.has_role(auth.uid(), 'admin');
  RETURN QUERY
    SELECT w.owner_id::text, w.owner_name, CASE WHEN _priv OR w.owner_id = auth.uid() THEN w.owner_email ELSE '' END, 'owner'::text, w.owner_title
      FROM workspaces w WHERE w.id = _ws
    UNION ALL
    SELECT m.id::text, m.name,
      CASE WHEN _priv OR lower(m.email) = lower(coalesce(auth.jwt()->>'email','')) THEN m.email ELSE '' END,
      m.role, m.title
      FROM workspace_members m WHERE m.workspace_id = _ws;
END $$;
REVOKE EXECUTE ON FUNCTION public.get_team(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_team(uuid) TO authenticated;

-- Assignees now point at team keys instead of e-mail addresses (backfill).
UPDATE public.goals g SET assignee = w.owner_id::text FROM public.workspaces w
  WHERE g.workspace_id = w.id AND g.assignee <> '' AND lower(g.assignee) = lower(w.owner_email);
UPDATE public.goals g SET assignee = m.id::text FROM public.workspace_members m
  WHERE g.workspace_id = m.workspace_id AND g.assignee <> '' AND lower(g.assignee) = lower(m.email);
UPDATE public.project_tasks t SET assignee = w.owner_id::text FROM public.workspaces w
  WHERE t.workspace_id = w.id AND t.assignee <> '' AND lower(t.assignee) = lower(w.owner_email);
UPDATE public.project_tasks t SET assignee = m.id::text FROM public.workspace_members m
  WHERE t.workspace_id = m.workspace_id AND t.assignee <> '' AND lower(t.assignee) = lower(m.email);
UPDATE public.goals g SET milestones = (
  SELECT coalesce(jsonb_agg(CASE WHEN coalesce(ms->>'assignee','') = '' THEN ms ELSE jsonb_set(ms, '{assignee}', to_jsonb(coalesce(
    (SELECT w.owner_id::text FROM public.workspaces w WHERE w.id = g.workspace_id AND lower(w.owner_email) = lower(ms->>'assignee')),
    (SELECT m.id::text FROM public.workspace_members m WHERE m.workspace_id = g.workspace_id AND lower(m.email) = lower(ms->>'assignee')),
    ms->>'assignee'))) END), '[]'::jsonb)
  FROM jsonb_array_elements(g.milestones) ms)
WHERE jsonb_typeof(g.milestones) = 'array' AND g.milestones::text LIKE '%@%';