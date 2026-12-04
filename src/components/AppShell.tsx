import { Link, useNavigate, useRouteContext } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { Wallet, NotebookText, FolderKanban, LayoutGrid, Target, GanttChart, NotebookPen, StickyNote, Printer, Award, Moon, Sun, LogOut, Share2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { usePlanner, initials } from "@/lib/planner";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { ShareDialog } from "@/components/ShareDialog";
import { PlanSwitcher } from "@/components/PlanSwitcher";
const logo = { url: "/ikoniska-logo.webp" };

const SECTIONS = [
  { title: "Privat", items: [{ to: "/anteckningar", label: "Anteckningar", icon: NotebookText }, { to: "/budget", label: "Budget", icon: Wallet }] },
  { title: "Projekt & Arbete", items: [
    { to: "/mal", label: "Mål & Projekt", icon: FolderKanban },
    { to: "/whiteboard", label: "Whiteboard", icon: StickyNote },
  ] },
  { title: "Strategi", items: [
    { to: "/oversikt", label: "Översikt", icon: LayoutGrid },
    { to: "/tidslinje", label: "Tidslinje", icon: GanttChart },
    { to: "/reflektion", label: "Reflektion", icon: NotebookPen },
    { to: "/arsbokslut", label: "Årsbokslut", icon: Award },
    { to: "/rapport", label: "Exportera", icon: Printer },
  ] },
] as const;
type NavItem = { to: "/anteckningar" | "/budget" | "/mal" | "/whiteboard" | "/oversikt" | "/tidslinje" | "/reflektion" | "/arsbokslut" | "/rapport"; label: string; icon: typeof LayoutGrid };
const NAV: NavItem[] = SECTIONS.flatMap((s) => [...s.items] as NavItem[]);
const MOBILE: string[] = ["/oversikt", "/anteckningar", "/mal", "/whiteboard", "/tidslinje"];

function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => { setDark(localStorage.getItem("theme") === "dark"); }, []);
  useEffect(() => { document.documentElement.classList.toggle("dark", dark); }, [dark]);
  return (
    <button aria-label="Byt tema" onClick={() => { localStorage.setItem("theme", dark ? "light" : "dark"); setDark(!dark); }}
      className="rounded-lg border bg-card p-2 text-muted-foreground transition hover:text-foreground">
      {dark ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  );
}

function PlanBar({ onShare }: { onShare: () => void }) {
  return (
    <div className="flex items-center gap-1.5">
      <PlanSwitcher />
      <button onClick={onShare} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90">
        <Share2 size={14} /> Dela
      </button>
    </div>
  );
}

function NameButton({ email, compact }: { email: string; compact?: boolean }) {
  const { myName } = usePlanner();
  const { user } = useRouteContext({ from: "/_authenticated" });
  const av = (user?.user_metadata as Record<string, string> | undefined)?.["avatar"];
  const ini = initials(myName || email || "?");
  if (compact) return <Link to="/profil" aria-label="Min profil" className="rounded-full focus-visible:outline-2 focus-visible:outline-ring"><ProfileAvatar id={av} initials={ini} size={34} /></Link>;
  return (
    <Link to="/profil" title="Min profil" className="flex w-full min-w-0 items-center gap-2 text-left hover:text-foreground">
      <ProfileAvatar id={av} initials={ini} size={28} />
      <span className="min-w-0"><span className="block truncate font-medium text-foreground">{myName || "Ange ditt namn"}</span><span className="block truncate">{email}</span></span>
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user } = useRouteContext({ from: "/_authenticated" });
  const email = user?.email ?? "";
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [share, setShare] = useState(false);
  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }
  return (
    <div className="min-h-screen md:flex">
      {share && <ShareDialog onClose={() => setShare(false)} />}
      <aside className="hidden w-60 shrink-0 flex-col border-r bg-sidebar p-4 md:flex md:sticky md:top-0 md:h-screen">
        <Link to="/oversikt" className="mb-6 block px-2">
          <img src={logo.url} alt="Ikoniska" className="logo-img h-9 w-auto" />
        </Link>
        <div className="mb-6 px-2"><PlanBar onShare={() => setShare(true)} /></div>
        <nav className="space-y-4 overflow-y-auto">
          {SECTIONS.map((sec) => (<div key={sec.title} className="space-y-1">
          <div className="px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">{sec.title}</div>
          {sec.items.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} activeOptions={{ exact: true }}
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground transition hover:bg-sidebar-accent hover:text-foreground"
              activeProps={{ className: "bg-sidebar-accent text-foreground font-medium" }}>
              <Icon size={16} /> {label}
            </Link>
          ))}
          </div>))}
        </nav>
        <div className="mt-auto space-y-3 px-2 text-xs text-muted-foreground">
          <NameButton email={email} />
          <div className="flex items-center justify-between">
            <button onClick={signOut} className="flex items-center gap-1.5 hover:text-foreground"><LogOut size={14} /> Logga ut</button>
            <ThemeToggle />
          </div>
        </div>
      </aside>
      <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-background/85 px-4 py-3 backdrop-blur md:hidden">
        <img src={logo.url} alt="Ikoniska" className="logo-img h-8 w-auto" />
        <div className="flex items-center gap-2">
          <PlanBar onShare={() => setShare(true)} />
          <NameButton email={email} compact />
          <button aria-label="Logga ut" onClick={signOut} className="rounded-lg border bg-card p-2 text-muted-foreground hover:text-foreground"><LogOut size={16} /></button>
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-6 md:px-10 md:pb-10 md:pt-10">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-background/95 backdrop-blur md:hidden">
        {NAV.filter((n) => MOBILE.includes(n.to)).map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} activeOptions={{ exact: true }} className="flex flex-col items-center gap-1 py-2.5 text-[11px] text-muted-foreground"
            activeProps={{ className: "text-primary" }}>
            <Icon size={18} />{label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">{title}</h1>
        {sub && <p className="mt-1.5 text-sm text-muted-foreground">{sub}</p>}
      </div>
      {children && <div className="flex gap-2">{children}</div>}
    </div>
  );
}
