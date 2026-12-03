import { supabase } from "@/integrations/supabase/client";

export const START_VIEWS = [
  { to: "/oversikt", label: "Översikt" },
  { to: "/anteckningar", label: "Anteckningar" },
  { to: "/mal", label: "Mål & Projekt" },
  { to: "/whiteboard", label: "Whiteboard" },
  { to: "/tidslinje", label: "Tidslinje" },
] as const;
export type StartView = (typeof START_VIEWS)[number]["to"];

/** Reads the signed-in user's chosen start page; falls back to Översikt. */
export async function getStartView(): Promise<StartView> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return "/oversikt";
  const { data } = await supabase.from("profiles").select("default_view").eq("id", u.user.id).maybeSingle();
  return START_VIEWS.find((v) => v.to === data?.default_view)?.to ?? "/oversikt";
}
