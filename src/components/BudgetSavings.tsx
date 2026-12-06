import { useState } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Coffee, Map, Pencil, Pizza, Plane, Plus, Target, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { money, savingsGoalsOptions, savingsMonths, savingsProgress, SAVING_EXAMPLES, SAVING_TIPS } from "@/lib/budget-savings";

type Goal = { id: string; name: string; target: number; saved: number };
type Mode = { kind: "edit"; goal: Goal | null } | { kind: "add" | "delete"; goal: Goal } | null;
const inputClass = "w-full rounded-md border bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-ring";
const exampleIcons = { coffee: Coffee, pizza: Pizza, map: Map, trip: Plane };

export function BudgetSavings({ capacity, period }: { capacity: number; period: string }) {
  const { data: goals } = useSuspenseQuery(savingsGoalsOptions);
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<Mode>(null);
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [saved, setSaved] = useState("");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);

  function edit(goal: Goal | null) {
    setName(goal?.name ?? ""); setTarget(goal ? String(goal.target) : "");
    setSaved(goal ? String(goal.saved) : "0"); setMode({ kind: "edit", goal });
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!mode || busy) return;
    if (mode.kind === "edit" && (!name.trim() || !Number.isFinite(Number(target)) || Number(target) <= 0 || !Number.isFinite(Number(saved)) || Number(saved) < 0)) return;
    if (mode.kind === "add" && (!Number.isFinite(Number(amount)) || Number(amount) <= 0)) return;
    setBusy(true);
    try {
      let error;
      if (mode.kind === "delete") {
        ({ error } = await supabase.from("budget_savings_goals").delete().eq("id", mode.goal.id));
      } else if (mode.kind === "add") {
        ({ error } = await supabase.from("budget_savings_goals").update({ saved: mode.goal.saved + Number(amount) }).eq("id", mode.goal.id));
      } else {
        const values = { name: name.trim(), target: Number(target), saved: Number(saved) };
        if (mode.goal) ({ error } = await supabase.from("budget_savings_goals").update(values).eq("id", mode.goal.id));
        else ({ error } = await supabase.from("budget_savings_goals").insert(values));
      }
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: savingsGoalsOptions.queryKey });
      setMode(null);
      toast.success("Sparmålet är sparat");
    } catch { toast.error("Kunde inte spara sparmålet. Försök igen."); }
    finally { setBusy(false); }
  }

  return (
    <>
      <section className="mt-8 border-t pt-6" aria-labelledby="savings-title">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div><h2 id="savings-title" className="flex items-center gap-2 text-lg font-semibold"><Target className="size-5 text-primary" /> Mina sparmål</h2>
            <p className="mt-1 text-sm text-muted-foreground">Sparutrymme {period}: <strong className="text-foreground">{money(capacity)}</strong> · sparposter och det som blir över.</p></div>
          <Button variant="outline" onClick={() => edit(null)}><Plus /> Nytt sparmål</Button>
        </div>
        {goals.length === 0 ? <p className="py-3 text-sm text-muted-foreground">Vad vill du lägga undan till? En buffert, en resa eller något du längtat efter.</p> : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {goals.map((goal) => {
              const progress = savingsProgress(goal.target, goal.saved);
              const months = savingsMonths(goal.target, goal.saved, capacity);
              return <article key={goal.id} className="min-w-0 rounded-lg border bg-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="min-w-0 break-words font-semibold">{goal.name}</h3>
                  <div className="flex shrink-0">
                    <Button variant="ghost" size="icon" aria-label={`Redigera ${goal.name}`} title="Redigera sparmål" onClick={() => edit(goal)}><Pencil /></Button>
                    <Button variant="ghost" size="icon" aria-label={`Ta bort sparmål ${goal.name}`} title="Ta bort sparmål" onClick={() => setMode({ kind: "delete", goal })}><Trash2 /></Button>
                  </div>
                </div>
                <p className="mt-2 text-sm"><strong>{money(goal.saved)}</strong> <span className="text-muted-foreground">av {money(goal.target)}</span></p>
                <progress className="mt-3 h-2 w-full overflow-hidden rounded-full accent-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary [&::-moz-progress-bar]:bg-primary" aria-label={`Framsteg för ${goal.name}`} max={100} value={progress} />
                <p className="mt-2 text-xs text-muted-foreground">{Math.round(progress)} % · {goal.saved >= goal.target ? "Målet är nått!" : `${money(goal.target - goal.saved)} kvar`}</p>
                <p className="mt-3 text-xs text-muted-foreground">{months === 0 ? "Dags att fira din insats." : months === null ? "Ingen spartidsprognos med nuvarande sparutrymme." : `Cirka ${months} mån om hela detta månadsutrymme går hit.`}</p>
                <Button variant="outline" size="sm" className="mt-4" onClick={() => { setAmount(""); setMode({ kind: "add", goal }); }}><Plus /> Lägg undan</Button>
              </article>;
            })}
          </div>
        )}
      </section>

      <section className="mt-8 border-t pt-6" aria-labelledby="inspiration-title">
        <h2 id="inspiration-title" className="text-lg font-semibold">Små pengar, stora möjligheter</h2>
        <p className="mt-1 text-sm text-muted-foreground">{money(capacity)} i månadsutrymme skulle kunna räcka till något av detta. Ungefärliga exempelpriser, inte faktiskt sparande.</p>
        <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {SAVING_EXAMPLES.map((example) => {
            const Icon = exampleIcons[example.icon];
            return <div key={example.name} className="min-w-0 border-l-2 border-primary/30 pl-3"><Icon className="mb-2 size-6 text-primary" />
              <p className="font-semibold">{Math.floor(capacity / example.price)} × {example.name}</p>
              <p className="mt-1 text-xs text-muted-foreground">Cirka {money(example.price)} styck</p>
            </div>;
          })}
        </div>
      </section>

      <section className="mt-8 border-t pt-6" aria-labelledby="tips-title">
        <h2 id="tips-title" className="text-lg font-semibold">Lite mindre utgifter, lite mer frihet</h2>
        <div className="mt-4 grid gap-x-8 gap-y-5 sm:grid-cols-2">
          {SAVING_TIPS.map((tip) => <article key={tip.category}>
            <p className="text-xs font-medium text-primary">{tip.category}</p><h3 className="mt-1 font-semibold">{tip.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{tip.text}</p>
          </article>)}
        </div>
      </section>

      <Dialog open={mode !== null} onOpenChange={(o) => { if (!o && !busy) setMode(null); }}>
        <DialogContent className="sm:max-w-sm">
          <form onSubmit={submit} className="space-y-4">
            <DialogHeader><DialogTitle>{mode?.kind === "delete" ? `Ta bort ${mode.goal.name}?` : mode?.kind === "add" ? `Lägg undan till ${mode.goal.name}` : mode?.goal ? "Redigera sparmål" : "Nytt sparmål"}</DialogTitle>
              <DialogDescription>{mode?.kind === "delete" ? "Bara sparmålet tas bort. Dina budgetposter påverkas inte." : "Sparat belopp är pengar du faktiskt lagt undan. Budgetens överskott flyttas inte automatiskt."}</DialogDescription></DialogHeader>
            {mode?.kind === "edit" && <>
              <label className="block space-y-1 text-sm"><span>Namn</span><input autoFocus required maxLength={80} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} /></label>
              <label className="block space-y-1 text-sm"><span>Målbelopp (kr)</span><input required type="number" min="0.01" step="0.01" className={inputClass} value={target} onChange={(e) => setTarget(e.target.value)} /></label>
              <label className="block space-y-1 text-sm"><span>Redan sparat (kr)</span><input required type="number" min="0" step="0.01" className={inputClass} value={saved} onChange={(e) => setSaved(e.target.value)} /></label>
            </>}
            {mode?.kind === "add" && <label className="block space-y-1 text-sm"><span>Belopp att lägga undan (kr)</span><input autoFocus required type="number" min="0.01" step="0.01" className={inputClass} value={amount} onChange={(e) => setAmount(e.target.value)} /></label>}
            <DialogFooter><Button type="button" variant="outline" disabled={busy} onClick={() => setMode(null)}>Avbryt</Button><Button disabled={busy} variant={mode?.kind === "delete" ? "destructive" : "default"} type="submit">{busy ? "Sparar…" : mode?.kind === "delete" ? "Ta bort" : "Spara"}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}