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

type Item = { id: string; section: string; label: string; amount: number; position: number; month: number | null; year: number | null; actual: number | null };
const SECTIONS = [
  { key: "income", title: "Inkomster", hint: "Lön efter skatt, sidoinkomster, bidrag", suggest: ["Lön", "Sidoinkomst", "Barnbidrag"] },
  { key: "fixed", title: "Fasta kostnader", hint: "Boende, lån, försäkringar, abonnemang", suggest: ["Boende", "Lån/ränta", "Försäkringar", "Abonnemang"] },
  { key: "variable", title: "Rörligt & sparande", hint: "Mat, transport, nöje, sparande", suggest: ["Mat", "Transport", "Nöje", "Sparande"] },
] as const;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Maj", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dec"];
const COLS = "id,section,label,amount,position,month,year,actual";
const kr = (n: number) => new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 0 }).format(n) + " kr";
const norm = (d: any): Item => ({ ...d, amount: Number(d.amount), actual: d.actual == null ? null : Number(d.actual) });
const key = (i: { section: string; label: string }) => i.section + "|" + i.label.trim().toLowerCase();

function Budget() {
  const year = new Date().getFullYear();
  const [items, setItems] = useState<Item[]>([]);
  const [view, setView] = useState<number>(0); // 0 = grundbudget, 1–12 = månad
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  useEffect(() => {
    supabase.from("budget_items").select(COLS).or(`month.is.null,year.eq.${year}`).order("position")
      .then(({ data, error }) => { if (error) toast.error("Kunde inte hämta budgeten"); else setItems((data ?? []).map(norm)); });
  }, [year]);

  const base = items.filter((i) => i.month == null);
  const monthRows = (m: number) => items.filter((i) => i.month === m && i.year === year);

  async function insert(row: Partial<Item>) {
    const { data, error } = await supabase.from("budget_items").insert({ section: "fixed", label: "", amount: 0, position: Date.now(), ...row } as any).select(COLS).single();
    if (error || !data) { toast.error("Kunde inte lägga till post"); return null; }
    const it = norm(data); setItems((l) => [...l, it]); return it;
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
  async function setActual(b: Item, m: number, v: number | null) {
    const ex = monthRows(m).find((r) => key(r) === key(b));
    if (ex) edit(ex.id, { actual: v });
    else await insert({ section: b.section, label: b.label, amount: b.amount, position: b.position, month: m, year, actual: v });
  }

  const sum = (s: string) => base.filter((i) => i.section === s).reduce((a, i) => a + (i.amount || 0), 0);
  const income = sum("income"), fixed = sum("fixed"), variable = sum("variable");
  const left = income - fixed - variable;
  const saving = base.filter((i) => i.section === "variable" && /spar/i.test(i.label)).reduce((a, i) => a + i.amount, 0);
  const input = "w-full min-w-0 rounded-lg border bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-primary";
  const chip = "rounded-full border px-3 py-1 text-xs hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary";

  // Faktiskt utfall för en månad: utfall där det finns, annars planerat.
  const actualOf = (b: Item, m: number) => monthRows(m).find((r) => key(r) === key(b))?.actual ?? null;
  const monthLeft = (m: number) => base.reduce((a, b) => { const v = actualOf(b, m) ?? b.amount; return a + (b.section === "income" ? v : -v); }, 0);
  const hasActual = (m: number) => monthRows(m).some((r) => r.actual != null);
  const doneMonths = MONTHS.map((_, i) => i + 1).filter(hasActual);
  const ytdActual = doneMonths.reduce((a, m) => a + monthLeft(m), 0);
  const ytdPlanned = doneMonths.length * left;

  const tab = (v: number, label: string) => (
    <button key={v} onClick={() => setView(v)} aria-pressed={view === v}
      className={"shrink-0 rounded-full px-3 py-1.5 text-sm focus-visible:outline-2 focus-visible:outline-primary " + (view === v ? "bg-foreground text-background" : "hover:bg-muted") + (v > 0 && hasActual(v) && view !== v ? " font-semibold" : "")}>{label}</button>
  );

  return (
    <>
      <PageHeader title="Budget" sub={view === 0 ? "Privat – din grundbudget för en vanlig månad. Bara du kan se den." : `Privat – uppföljning ${(MONTHS[view - 1] ?? "").toLowerCase()} ${year}. Fyll i faktiskt utfall där det avviker.`} />
      <div className="mb-5 flex gap-1 overflow-x-auto pb-1" role="toolbar" aria-label="Välj vy">
        {tab(0, "Grundbudget")}
        {MONTHS.map((m, i) => tab(i + 1, m))}
      </div>

      {view === 0 ? (
        <>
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
              const list = base.filter((i) => i.section === s.key);
              const rest = s.suggest.filter((l) => !list.some((i) => i.label.trim().toLowerCase() === l.toLowerCase()));
              const showPanel = list.length === 0 || open[s.key];
              const close = () => setOpen((o) => ({ ...o, [s.key]: false }));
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
                  {showPanel ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {rest.map((l) => <button key={l} onClick={() => { close(); insert({ section: s.key, label: l }); }} className={chip}>+ {l}</button>)}
                      <button onClick={() => { close(); insert({ section: s.key }); }} className={chip}>+ Tom rad</button>
                      {list.length > 0 && <button onClick={close} className="rounded-full px-3 py-1 text-xs text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary">Avbryt</button>}
                    </div>
                  ) : (
                    <button className={btnGhost + " mt-3"} onClick={() => setOpen((o) => ({ ...o, [s.key]: true }))}><Plus size={15} /> Lägg till post</button>
                  )}
                </section>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <div className="mb-6 grid gap-3 sm:grid-cols-3">
            {[["Planerat kvar", left, false], ["Faktiskt kvar", monthLeft(view), true], ["Sparat hittills i år", ytdActual, true]].map(([l, v, signed]) => (
              <div key={l as string} className="rounded-2xl border bg-card p-4">
                <div className="text-xs text-muted-foreground">{l as string}</div>
                <div className={"mt-1 text-xl font-semibold " + (signed && (v as number) < 0 ? "text-destructive" : "")}>{kr(v as number)}</div>
              </div>
            ))}
          </div>
          {base.length === 0 ? (
            <p className="rounded-2xl border bg-card p-5 text-sm text-muted-foreground">Lägg först upp din grundbudget, så fylls månaderna i automatiskt.</p>
          ) : (
            <div className="grid gap-4 lg:grid-cols-3">
              {SECTIONS.map((s) => {
                const list = base.filter((i) => i.section === s.key);
                return (
                  <section key={s.key} className="rounded-2xl border bg-card p-5" aria-labelledby={`m-${s.key}`}>
                    <h2 id={`m-${s.key}`} className="mb-3 font-semibold">{s.title}</h2>
                    <div className="mb-1 grid grid-cols-[minmax(0,1fr)_5.5rem_6.5rem] gap-2 text-xs text-muted-foreground"><span>Post</span><span className="text-right">Planerat</span><span className="text-right">Utfall</span></div>
                    <ul className="space-y-2">
                      {list.map((b) => {
                        const a = actualOf(b, view);
                        return (
                          <li key={b.id} className="grid grid-cols-[minmax(0,1fr)_5.5rem_6.5rem] items-center gap-2">
                            <span className="truncate text-sm">{b.label || "Namnlös"}</span>
                            <span className="text-right text-sm text-muted-foreground">{kr(b.amount)}</span>
                            <input aria-label={`Utfall för ${b.label || "post"}`} type="number" inputMode="numeric" min={0} className={input + " text-right"} value={a ?? ""} placeholder={String(b.amount || 0)}
                              onChange={(e) => setActual(b, view, e.target.value === "" ? null : Number(e.target.value) || 0)} />
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}
          <section className="mt-6 rounded-2xl border bg-card p-5" aria-labelledby="arsoversikt">
            <h2 id="arsoversikt" className="mb-1 font-semibold">Årsöversikt {year}</h2>
            <p className="mb-4 text-xs text-muted-foreground">Kvar per månad. Månader utan utfall räknas som planerat. Hittills i år: {kr(ytdActual)} mot planerat {kr(ytdPlanned)}.</p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-12">
              {MONTHS.map((m, i) => {
                const v = monthLeft(i + 1);
                return (
                  <button key={m} onClick={() => setView(i + 1)} className={"rounded-xl border p-2 text-left focus-visible:outline-2 focus-visible:outline-primary " + (view === i + 1 ? "border-primary" : "")}>
                    <div className="text-xs text-muted-foreground">{m}{hasActual(i + 1) ? " ✓" : ""}</div>
                    <div className={"text-sm font-semibold " + (v < 0 ? "text-destructive" : "")}>{kr(v)}</div>
                  </button>
                );
              })}
            </div>
          </section>
        </>
      )}
    </>
  );
}
