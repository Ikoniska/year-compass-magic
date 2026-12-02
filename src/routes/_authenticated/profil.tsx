import { createFileRoute, useRouteContext } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BadgeCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { usePlanner, initials } from "@/lib/planner";
import { AVATARS, ProfileAvatar } from "@/components/ProfileAvatar";

export const Route = createFileRoute("/_authenticated/profil")({
  head: () => ({ meta: [{ title: "Min profil – Ikoniska" }] }),
  component: Profile,
});

const card = "rounded-2xl border bg-card p-5 space-y-4";
const input = "w-full rounded-lg border bg-background px-3 py-2 text-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring";

function Profile() {
  const { user } = useRouteContext({ from: "/_authenticated" });
  const { myName, setDisplayName, reloadMembers } = usePlanner();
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
