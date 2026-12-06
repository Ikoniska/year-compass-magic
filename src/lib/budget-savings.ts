import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const savingsGoalsOptions = queryOptions({
  queryKey: ["private-budget-savings-goals"],
  queryFn: async () => {
    const { data, error } = await supabase.from("budget_savings_goals").select("id,name,target,saved").order("created_at");
    if (error) throw error;
    return (data ?? []).map((g) => ({ ...g, target: Number(g.target), saved: Number(g.saved) }));
  },
});

export const money = (n: number) => new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 0 }).format(n) + " kr";

export function savingsProgress(target: number, saved: number) {
  return Math.min(100, Math.max(0, saved / target * 100));
}

export function savingsMonths(target: number, saved: number, monthly: number) {
  if (saved >= target) return 0;
  return monthly > 0 ? Math.ceil((target - saved) / monthly) : null;
}

export function savingsCapacity(saving: number, left: number) {
  return Math.max(0, saving + left);
}

export function addedActual(actual: number | null, amount: number) {
  if (!Number.isFinite(amount) || amount <= 0) throw new Error("Ange ett belopp större än noll");
  return (actual ?? 0) + amount;
}

export const SAVING_EXAMPLES = [
  { name: "en fika", price: 60, icon: "coffee" },
  { name: "en pizzakväll", price: 150, icon: "pizza" },
  { name: "en utflyktsdag", price: 500, icon: "map" },
  { name: "en weekend", price: 4000, icon: "trip" },
] as const;

export const SAVING_TIPS = [
  { category: "Mat & kaffe", title: "Matlådan får följa med", text: "Byt två luncher ute mot matlådor. Räkna skillnaden med dina egna priser." },
  { category: "Abonnemang", title: "En tjänst i taget", text: "Pausa en streamingtjänst du inte använder och växla när du vill se något nytt." },
  { category: "Transport", title: "Den korta resan", text: "Gå eller cykla en kort sträcka när det passar, i stället för bilen eller en enkelbiljett." },
  { category: "Nöje & shopping", title: "En gratishelg", text: "Prova en promenad med picknick, biblioteket eller en spelkväll hemma. Låt ett spontanköp vänta 30 dagar." },
] as const;