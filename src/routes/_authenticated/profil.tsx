import { createFileRoute, Link, useRouteContext } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BadgeCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { usePlanner, initials } from "@/lib/planner";
import { START_VIEWS } from "@/lib/start-view";
import { AVATARS, ProfileAvatar } from "@/components/ProfileAvatar";

export const Route = createFileRoute("/_authenticated/profil")({
  head: () => ({ meta: [{ title: "Min profil – Ikoniska" }] }),
  component: Profile,
});

const TOP_TITLES = ["Projektledare", "Delprojektledare", "Produktägare", "Teammedlem / Projektdeltagare", "Verksamhetsutvecklare"];
const MORE_TITLES = ["Entreprenör / Grundare", "Designer", "Utvecklare / Tech Lead", "Marknadsförare", "Ekonom / Controller", "Koordinator", "Konsult"];
const COL_LABEL: Record<string, string> = { todo: "Att göra", doing: "Pågår", done: "Klart" };
type MyTask = { id: string; title: string; col: string; due: string | null; goal_id: string; workspace_id: string; kind: "task" | "goal" | "milestone"; goalTitle?: string | undefined };

const card = "rounded-2xl border bg-card p-5 space-y-4";
const input = "w-full rounded-lg border bg-background px-3 py-2 text-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring";

function Profile() {
  const { user } = useRouteContext({ from: "/_authenticated" });
  const { myName, setDisplayName, reloadMembers, workspaces, switchWorkspace } = usePlanner();
  const [title, setTitle] = useState(""); const [showMore, setShowMore] = useState(false);
  const [startView, setStartView] = useState("/oversikt");
  const [tasks, setTasks] = useState<MyTask[] | null>(null);
  const meta = (user?.user_metadata ?? {}) as Record<string, string>;
  const [first, setFirst] = useState(""); const [last, setLast] = useState("");
  const [avatar, setAvatar] = useState(meta["avatar"] ?? "");
  const [pw, setPw] = useState(""); const [pw2, setPw2] = useState("");
  const verified = !!user?.email_confirmed_at;
  const providers = (user?.app_metadata?.["providers"] as string[] | undefined) ?? [user?.app_metadata?.provider ?? "email"];
  const hasPassword = providers.includes("email");

  useEffect(() => {
    const [f = "", ...rest] = myName.split(" ");
    setFirst(f); setLast(rest.join(" "));
  }, [myName]);

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("personal_title,default_view").eq("id", user.id).maybeSingle().then(({ data }) => { setTitle(data?.personal_title ?? ""); setStartView(data?.default_view ?? "/oversikt"); });
  }, [user]);

  useEffect(() => {
    if (!user || !workspaces.length) return;
    (async () => {
      // Your team keys: your user id (as owner) + your member rows (RLS only returns your own).
      const { data: mem } = await supabase.from("workspace_members").select("id").ilike("email", user.email ?? "");
      const keys = [user.id, ...(mem ?? []).map((m) => m.id)];
      const ws = workspaces.map((w) => w.id);
      const [t, g] = await Promise.all([
        supabase.from("project_tasks").select("id,title,col,due,goal_id,workspace_id").in("workspace_id", ws).in("assignee", keys).order("due", { nullsFirst: false }),
        supabase.from("goals").select("id,title,status,workspace_id,assignee,milestones").in("workspace_id", ws),
      ]);
      const goalTitle = Object.fromEntries((g.data ?? []).map((x) => [x.id, x.title]));
      const out: MyTask[] = (t.data ?? []).map((x) => ({ ...x, kind: "task", goalTitle: goalTitle[x.goal_id] }));
      for (const x of g.data ?? []) {
        if (keys.includes(x.assignee)) out.push({ id: x.id, title: x.title, col: x.status === "slutford" ? "done" : "", due: null, goal_id: x.id, workspace_id: x.workspace_id ?? "", kind: "goal" });
        for (const m of (x.milestones as unknown as { id: string; title: string; done: boolean; assignee?: string }[]) ?? [])
          if (m.assignee && keys.includes(m.assignee)) out.push({ id: m.id, title: m.title, col: m.done ? "done" : "", due: null, goal_id: x.id, workspace_id: x.workspace_id ?? "", kind: "milestone", goalTitle: x.title });
      }
      setTasks(out);
    })();
  }, [user, workspaces]);

  const saveTitle = async (v: string) => {
    setTitle(v);
    if (!user) return;
    const { error } = await supabase.from("profiles").upsert({ id: user.id, personal_title: v.trim(), updated_at: new Date().toISOString() });
    if (error) toast.error("Kunde inte spara titeln"); else toast.success("Titeln sparades");
  };
  const saveStart = async (v: string) => {
    setStartView(v);
    if (!user) return;
    const { error } = await supabase.from("profiles").upsert({ id: user.id, default_view: v, updated_at: new Date().toISOString() });
    if (error) toast.error("Kunde inte spara startsidan"); else toast.success("Startsidan sparades");
  };
  const own = workspaces.filter((w) => w.owner_id === user?.id);
  const shared = workspaces.filter((w) => w.owner_id !== user?.id);
  const wsName = (id: string) => workspaces.find((w) => w.id === id)?.name ?? "";
  const open = tasks?.filter((t) => t.col !== "done") ?? [];
  const chip = (on: boolean) => `rounded-full border px-3 py-1 text-sm focus-visible:outline-2 focus-visible:outline-ring ${on ? "border-primary bg-primary/10 text-primary" : "hover:bg-muted"}`;

  const saveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!first.trim()) { toast.error("Förnamn måste fyllas i"); return; }
    await setDisplayName([first.trim(), last.trim()].filter(Boolean).join(" "));
  };
  const pickAvatar = async (id: string) => {
    setAvatar(id);
    const [{ error }] = await Promise.all([supabase.rpc("set_avatar", { _avatar: id }), supabase.auth.updateUser({ data: { avatar: id } })]);
    if (error) toast.error("Kunde inte spara avataren"); else { reloadMembers(); toast.success("Avataren sparades"); }
  };
  const savePw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 8) { toast.error("Lösenordet måste ha minst 8 tecken"); return; }
    if (pw !== pw2) { toast.error("Lösenorden matchar inte"); return; }
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) toast.error("Kunde inte byta lösenord: " + error.message); else { toast.success("Lösenordet är bytt"); setPw(""); setPw2(""); }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="flex items-center gap-4">
        <ProfileAvatar id={avatar} initials={initials(myName || user?.email || "?")} size={64} />
        <div className="min-w-0"><h1 className="truncate text-2xl font-semibold">Min profil</h1><p className="truncate text-sm text-muted-foreground">{myName || "Ange ditt namn nedan"}</p></div>
      </header>

      <section className={card} aria-labelledby="id-h">
        <h2 id="id-h" className="font-semibold">Identitet & bild</h2>
        <div>
          <p className="mb-2 text-sm text-muted-foreground">Välj avatar</p>
          <div className="flex flex-wrap gap-3">
            <button onClick={() => pickAvatar("")} aria-pressed={!avatar} aria-label="Initialer"
              className={`rounded-full p-0.5 ring-offset-2 ring-offset-card focus-visible:outline-2 focus-visible:outline-ring ${!avatar ? "ring-2 ring-primary" : ""}`}>
              <ProfileAvatar initials={initials(myName || user?.email || "?")} size={48} />
            </button>
            {AVATARS.map((a) => (
              <button key={a.id} onClick={() => pickAvatar(a.id)} aria-pressed={avatar === a.id} aria-label={a.label} title={a.label}
                className={`rounded-full p-0.5 ring-offset-2 ring-offset-card focus-visible:outline-2 focus-visible:outline-ring ${avatar === a.id ? "ring-2 ring-primary" : ""}`}>
                <ProfileAvatar id={a.id} initials="" size={48} />
              </button>
            ))}
          </div>
        </div>
        <form onSubmit={saveName} className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">Förnamn *<input required value={first} onChange={(e) => setFirst(e.target.value)} className={input + " mt-1"} /></label>
          <label className="text-sm">Efternamn <span className="text-muted-foreground">(valfritt)</span><input value={last} onChange={(e) => setLast(e.target.value)} className={input + " mt-1"} /></label>
          <div className="sm:col-span-2"><button className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Spara namn</button></div>
        </form>
        <div className="text-sm">
          <p className="text-muted-foreground">E-post</p>
          <p className="flex min-w-0 items-center gap-2"><span className="truncate">{user?.email}</span>
            {verified && <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-cat-halsa/15 px-2 py-0.5 text-xs text-cat-halsa"><BadgeCheck size={12} /> Verifierad</span>}</p>
        </div>
      </section>

      <section className={card} aria-labelledby="title-h">
        <div><h2 id="title-h" className="font-semibold">Arbetsroll</h2>
          <p className="text-sm text-muted-foreground">Din personliga titel. Den syns bara här och ändrar inte titlar eller behörigheter i projekt.</p></div>
        <div className="flex flex-wrap gap-2">
          {[...TOP_TITLES, ...(showMore ? MORE_TITLES : [])].map((t) => (
            <button key={t} type="button" aria-pressed={title === t} onClick={() => saveTitle(title === t ? "" : t)} className={chip(title === t)}>{t}</button>
          ))}
          <button type="button" onClick={() => setShowMore((v) => !v)} className="rounded-full px-3 py-1 text-sm text-primary hover:underline">{showMore ? "Visa färre" : "Visa fler"}</button>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); saveTitle(title); }} className="flex gap-2">
          <label className="sr-only" htmlFor="own-title">Egen titel</label>
          <input id="own-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Eller skriv en egen titel" className={input} maxLength={60} />
          <button className="shrink-0 rounded-lg border px-4 py-2 text-sm font-medium">Spara</button>
        </form>
      </section>

      <section className={card} aria-labelledby="ws-h">
        <h2 id="ws-h" className="font-semibold">Mina projekt</h2>
        {[{ label: "Egna", list: own }, { label: "Delade med mig", list: shared }].map((grp) => grp.list.length > 0 && (
          <div key={grp.label}>
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">{grp.label}</p>
            <ul className="divide-y rounded-lg border">
              {grp.list.map((w) => (
                <li key={w.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-2 text-sm">
                  <span className="flex min-w-0 items-center gap-2"><span className="truncate">{w.name}</span>{grp.list === shared && <Users size={14} className="shrink-0 text-muted-foreground" aria-label="Delad" />}</span>
                  <span className="text-xs text-muted-foreground">{grp.list === own ? "Ägare" : w.owner_name ? `av ${w.owner_name}` : "Delad"}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className={card} aria-labelledby="tasks-h">
        <h2 id="tasks-h" className="font-semibold">Mina tilldelade uppgifter</h2>
        {tasks === null ? <p className="text-sm text-muted-foreground">Hämtar…</p>
          : open.length === 0 ? <p className="text-sm text-muted-foreground">Du har inga öppna uppgifter just nu.</p>
          : <ul className="divide-y rounded-lg border">
              {open.map((t) => (
                <li key={t.kind + t.id}>
                  <Link to={t.kind === "goal" ? "/mal" : "/projekt/$goalId"} params={{ goalId: t.goal_id }} onClick={() => switchWorkspace(t.workspace_id)}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-2 text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
                    <span className="min-w-0"><span className="block truncate font-medium">{t.title || "Namnlös"}</span>
                      <span className="block truncate text-xs text-muted-foreground">{wsName(t.workspace_id)}{t.goalTitle ? ` · ${t.goalTitle}` : ""}</span></span>
                    <span className="shrink-0 text-xs text-muted-foreground">{t.kind === "task" ? COL_LABEL[t.col] ?? "" : t.kind === "goal" ? "Mål" : "Delmål"}{t.due ? ` · ${t.due}` : ""}</span>
                  </Link>
                </li>
              ))}
            </ul>}
      </section>

      <section className={card} aria-labelledby="start-h">
        <div><h2 id="start-h" className="font-semibold">Startsida</h2>
          <p className="text-sm text-muted-foreground">Sidan du hamnar på när du loggar in.</p></div>
        <label className="sr-only" htmlFor="start-view">Startsida</label>
        <select id="start-view" value={startView} onChange={(e) => saveStart(e.target.value)} className={input + " sm:max-w-xs"}>
          {START_VIEWS.map((v) => <option key={v.to} value={v.to}>{v.label}</option>)}
        </select>
      </section>

      <section className={card} aria-labelledby="sec-h">
        <h2 id="sec-h" className="font-semibold">Säkerhet & data</h2>
        {hasPassword ? (
          <form onSubmit={savePw} className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">Nytt lösenord<input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} className={input + " mt-1"} /></label>
            <label className="text-sm">Upprepa lösenord<input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} className={input + " mt-1"} /></label>
            <div className="sm:col-span-2"><button className="rounded-lg border px-4 py-2 text-sm font-medium">Byt lösenord</button></div>
          </form>
        ) : <p className="text-sm text-muted-foreground">Du loggar in med Google, så ditt lösenord hanteras hos Google.</p>}
      </section>
    </div>
  );
}
