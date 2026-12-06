import { Link, useNavigate, useRouteContext } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { Wallet, NotebookText, FolderKanban, LayoutGrid, Target, GanttChart, NotebookPen, StickyNote, Printer, Award, Moon, Sun, LogOut, Share2, Menu, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { usePlanner, initials } from "@/lib/planner";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { ShareDialog } from "@/components/ShareDialog";
import { PlanSwitcher } from "@/components/PlanSwitcher";
const logo = { url: "/ikoniska-logo.webp" };

const SECTIONS = [
  { title: "Personligt", items: [
    { to: "/oversikt", label: "Översikt", icon: LayoutGrid },
    { to: "/anteckningar", label: "Anteckningar", icon: NotebookText },
    { to: "/budget", label: "Budget", icon: Wallet },
    { to: "/mal", label: "Mål & Projekt", icon: FolderKanban },
    { to: "/whiteboard", label: "Whiteboard", icon: StickyNote },
    { to: "/tidslinje", label: "Tidslinje", icon: GanttChart },
    { to: "/reflektion", label: "Reflektion", icon: NotebookPen },
    { to: "/arsbokslut", label: "Årsbokslut", icon: Award },
  ] },
  { title: "Samarbete", items: [
    { to: "/rapport", label: "Exportera", icon: Printer },
  ] },
] as const;
type NavItem = { to: "/anteckningar" | "/budget" | "/mal" | "/whiteboard" | "/oversikt" | "/tidslinje" | "/reflektion" | "/arsbokslut" | "/rapport"; label: string; icon: typeof LayoutGrid };
const NAV: NavItem[] = SECTIONS.flatMap((s) => [...s.items] as NavItem[]);
const MOBILE: string[] = ["/oversikt", "/anteckningar", "/budget", "/mal"];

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

function NavList({ onNavigate, onShare }: { onNavigate?: () => void; onShare: () => void }) {
  return (
    <nav className="space-y-5">
      {SECTIONS.map((sec) => (<div key={sec.title} className="space-y-1">
        <div className="px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">{sec.title}</div>
        {sec.items.map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} activeOptions={{ exact: true }} onClick={onNavigate}
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground transition hover:bg-sidebar-accent hover:text-foreground"
            activeProps={{ className: "bg-sidebar-accent text-foreground font-medium" }}>
            <Icon size={16} /> {label}
          </Link>
        ))}
        {sec.title === "Samarbete" && (
          <button onClick={() => { onNavigate?.(); onShare(); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-muted-foreground transition hover:bg-sidebar-accent hover:text-foreground">
            <Share2 size={16} /> Dela projekt
          </button>
        )}
      </div>))}
    </nav>
  );
}

function PlanBar({ onShare }: { onShare: () => void }) {
  return (
    <div className="flex items-center gap-1.5">
      <PlanSwitcher />
      <button onClick={onShare} aria-label="Dela projekt" title="Dela projekt" className="shrink-0 rounded-lg p-1.5 text-muted-foreground transition hover:bg-sidebar-accent hover:text-foreground">
        <Share2 size={15} />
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
  const [menu, setMenu] = useState(false);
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
        <div className="overflow-y-auto"><NavList onShare={() => setShare(true)} /></div>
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
          <NameButton email={email} compact />
          <button aria-label="Öppna meny" onClick={() => setMenu(true)} className="rounded-lg border bg-card p-2 text-muted-foreground hover:text-foreground"><Menu size={18} /></button>
        </div>
      </header>
      {menu && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Meny">
          <button aria-label="Stäng meny" className="absolute inset-0 bg-black/40" onClick={() => setMenu(false)} />
          <div className="absolute inset-y-0 right-0 flex w-[85%] max-w-xs flex-col gap-5 overflow-y-auto border-l bg-sidebar p-4">
            <div className="flex items-center justify-between">
              <PlanSwitcher />
              <button aria-label="Stäng meny" onClick={() => setMenu(false)} className="rounded-lg p-2 text-muted-foreground hover:text-foreground"><X size={18} /></button>
            </div>
            <NavList onNavigate={() => setMenu(false)} onShare={() => setShare(true)} />
            <div className="mt-auto flex items-center justify-between border-t pt-4 text-sm text-muted-foreground">
              <button onClick={signOut} className="flex items-center gap-1.5 hover:text-foreground"><LogOut size={15} /> Logga ut</button>
              <ThemeToggle />
            </div>
          </div>
        </div>
      )}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-6 md:px-10 md:pb-10 md:pt-10">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-background/95 backdrop-blur md:hidden">
        {NAV.filter((n) => MOBILE.includes(n.to)).map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} activeOptions={{ exact: true }} className="flex flex-col items-center gap-1 py-2.5 text-[11px] text-muted-foreground"
            activeProps={{ className: "text-primary" }}>
            <Icon size={18} />{label}
          </Link>
        ))}
        <button onClick={() => setMenu(true)} className="flex flex-col items-center gap-1 py-2.5 text-[11px] text-muted-foreground"><Menu size={18} />Meny</button>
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
