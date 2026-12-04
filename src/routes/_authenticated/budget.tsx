import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/AppShell";
import { btnGhost } from "@/components/Dialogs";

export const Route = createFileRoute("/_authenticated/budget")({
  head: () => ({
    meta: [
      { title: "Budget – Ikoniska" },
      { name: "description", content: "Din privata grundbudget som bara du kan se." },
    ],
  }),
  component: Budget,
});

type Item = { id: string; section: string; label: string; amount: number; position: number };
const SECTIONS = [
  { key: "income", title: "Inkomster", hint: "Lön efter skatt, sidoinkomster, bidrag", suggest: ["Lön", "Sidoinkomst", "Barnbidrag"] },
  { key: "fixed", title: "Fasta kostnader", hint: "Boende, lån, försäkringar, abonnemang", suggest: ["Boende", "Lån/ränta", "Försäkringar", "Abonnemang"] },
  { key: "variable", title: "Rörligt & sparande", hint: "Mat, transport, nöje, sparande", suggest: ["Mat", "Transport", "Nöje", "Sparande"] },
] as const;
const kr = (n: number) => new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 0 }).format(n) + " kr";

function Budget() {
  const [items, setItems] = useState<Item[]>([]);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  useEffect(() => {
    supabase.from("budget_items").select("id,section,label,amount,position").is("month", null).order("position")
      .then(({ data, error }) => { if (error) toast.error("Kunde inte hämta budgeten"); else setItems((data ?? []).map((d) => ({ ...d, amount: Number(d.amount) }))); });
  }, []);

  async function add(section: string, label = "") {
    const { data, error } = await supabase.from("budget_items").insert({ section, label, amount: 0, position: Date.now() })
      .select("id,section,label,amount,position").single();
    if (error || !data) { toast.error("Kunde inte lägga till post"); return; }
    setItems((l) => [...l, { ...data, amount: Number(data.amount) }]);
  }
  function edit(id: string, p: Partial<Item>) {
    setItems((l) => l.map((i) => (i.id === id ? { ...i, ...p } : i)));
    clearTimeout(timers.current[id]);
    timers.current[id] = setTimeout(() => {
      supabase.from("budget_items").update(p).eq("id", id).then(({ error }) => error && toast.error("Kunde inte spara"));
    }, 500);
  }
  async function remove(id: string) {
    const { error } = await supabase.from("budget_items").delete().eq("id", id);
    if (error) { toast.error("Kunde inte ta bort"); return; }
    setItems((l) => l.filter((i) => i.id !== id));
  }

  const sum = (s: string) => items.filter((i) => i.section === s).reduce((a, i) => a + (i.amount || 0), 0);
  const income = sum("income"), fixed = sum("fixed"), variable = sum("variable");
  const left = income - fixed - variable;
  const saving = items.filter((i) => i.section === "variable" && /spar/i.test(i.label)).reduce((a, i) => a + i.amount, 0);
  const input = "w-full min-w-0 rounded-lg border bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-primary";

  return (
    <>
      <PageHeader title="Budget" sub="Privat – din grundbudget för en vanlig månad. Bara du kan se den." />
      <div className="mb-6 grid gap-3 sm:grid-cols-4">
        {[["Inkomster", income], ["Fasta kostnader", fixed], ["Rörligt & sparande", variable], ["Kvar varje månad", left]].map(([l, v]) => (
          <div key={l as string} className="rounded-2xl border bg-card p-4">
            <div className="text-xs text-muted-foreground">{l}</div>
            <div className={"mt-1 text-xl font-semibold " + (l === "Kvar varje månad" && (v as number) < 0 ? "text-destructive" : "")}>{kr(v as number)}</div>
          </div>
        ))}
      </div>
      {income > 0 && <p className="mb-6 text-sm text-muted-foreground">Sparkvot: <strong className="text-foreground">{Math.round(((saving + Math.max(left, 0)) / income) * 100)} %</strong> (sparposter plus det som blir över)</p>}
      <div className="grid gap-4 lg:grid-cols-3">
        {SECTIONS.map((s) => {
          const list = items.filter((i) => i.section === s.key);
          return (
            <section key={s.key} className="rounded-2xl border bg-card p-5" aria-labelledby={`b-${s.key}`}>
              <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                <div className="min-w-0"><h2 id={`b-${s.key}`} className="font-semibold">{s.title}</h2><p className="text-xs text-muted-foreground">{s.hint}</p></div>
                <span className="shrink-0 font-semibold">{kr(sum(s.key))}</span>
              </div>
              <ul className="space-y-2">
                {list.map((i) => (
                  <li key={i.id} className="grid grid-cols-[minmax(0,1fr)_7rem_auto] items-center gap-2">
                    <input aria-label="Namn på post" className={input} value={i.label} placeholder="Namn" onChange={(e) => edit(i.id, { label: e.target.value })} />
                    <input aria-label={`Belopp för ${i.label || "post"}`} type="number" inputMode="numeric" min={0} className={input + " text-right"} value={i.amount || ""} placeholder="0"
                      onChange={(e) => edit(i.id, { amount: Number(e.target.value) || 0 })} />
                    <button aria-label={`Ta bort ${i.label || "post"}`} onClick={() => remove(i.id)} className="shrink-0 rounded-lg p-2 text-muted-foreground hover:text-destructive focus-visible:outline-2 focus-visible:outline-primary"><Trash2 size={15} /></button>
                  </li>
                ))}
              </ul>
              {(() => {
                const left = s.suggest.filter((l) => !list.some((i) => i.label.trim().toLowerCase() === l.toLowerCase()));
                return left.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {left.map((l) => <button key={l} onClick={() => add(s.key, l)} className="rounded-full border px-3 py-1 text-xs hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary">+ {l}</button>)}
                  </div>
                );
              })()}
              <button className={btnGhost + " mt-3"} onClick={() => add(s.key)}><Plus size={15} /> Lägg till post</button>
            </section>
          );
        })}
      </div>
    </>
  );
}
