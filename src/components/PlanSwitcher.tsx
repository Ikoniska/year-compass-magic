import { useState } from "react";
import { Check, ChevronsUpDown, Folder, Pencil, Plus, Trash2, Users } from "lucide-react";
import { usePlanner } from "@/lib/planner";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Mode = null | "create" | "rename" | "delete" | "last";

const DELETED = [
  "Mål och delmål",
  "Projektuppgifter (Kanban) och projektstatus",
  "Tidslinjehändelser",
  "Whiteboard-lappar och ritade skisser",
  "Kommentarer, även kvartalskommentarer",
  "Delningslänken och dess lösenord",
  "Inbjudna medlemmars tillgång till projektet",
];

export function PlanSwitcher() {
  const { workspaces, wsId, workspace, role, me, switchWorkspace, createWorkspace, updateWorkspace, deleteWorkspace } = usePlanner();
  const [mode, setMode] = useState<Mode>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const isOwner = role === "owner";
  const shared = (w: (typeof workspaces)[number]) => w.owner_email !== me;

  const open = (m: Mode) => { setName(m === "rename" ? workspace?.name ?? "" : ""); setMode(m); };
  const close = () => { if (!busy) setMode(null); };
  const run = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); setMode(null); } finally { setBusy(false); } };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim(); if (!n) return;
    run(() => (mode === "create" ? createWorkspace(n) : updateWorkspace({ name: n })));
  };
  const askDelete = () => open(workspaces.length <= 1 ? "last" : "delete");

  return (
    <>
      <div className="flex min-w-0 flex-1 items-center gap-1.5">
        <DropdownMenu>
          <DropdownMenuTrigger aria-label="Välj projekt"
            className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border bg-card px-2.5 py-1.5 text-left text-xs font-medium shadow-xs transition hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-ring">
            <Folder size={14} className="shrink-0 text-primary" />
            <span className="min-w-0 flex-1 truncate">{workspace?.name ?? "Projekt"}</span>
            <ChevronsUpDown size={13} className="shrink-0 text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64 rounded-xl bg-popover/95 p-1.5 shadow-lg backdrop-blur-md">
            <DropdownMenuLabel className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Projekt</DropdownMenuLabel>
            {workspaces.map((w) => (
              <DropdownMenuItem key={w.id} onSelect={() => switchWorkspace(w.id)} className="gap-2 rounded-lg">
                <Check size={14} className={w.id === wsId ? "text-primary" : "invisible"} />
                <span className="min-w-0 flex-1 truncate">{w.name}</span>
                {shared(w) && <span title={`Delas av ${w.owner_name || "annan användare"}`} className="inline-flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground"><Users size={12} /> Delad</span>}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => open("create")} className="gap-2 rounded-lg"><Plus size={14} /> Nytt projekt…</DropdownMenuItem>
            {isOwner && <DropdownMenuItem onSelect={() => open("rename")} className="gap-2 rounded-lg"><Pencil size={14} /> Döp om projekt…</DropdownMenuItem>}
            {isOwner && <DropdownMenuItem onSelect={askDelete} className="gap-2 rounded-lg text-destructive focus:text-destructive"><Trash2 size={14} /> Ta bort projekt…</DropdownMenuItem>}
          </DropdownMenuContent>
        </DropdownMenu>
        <button aria-label="Nytt projekt" title="Nytt projekt" onClick={() => open("create")}
          className="shrink-0 rounded-lg border bg-card p-1.5 text-muted-foreground transition hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
          <Plus size={14} />
        </button>
      </div>

      <Dialog open={mode === "create" || mode === "rename"} onOpenChange={(o) => !o && close()}>
        <DialogContent className="sm:max-w-sm">
          <form onSubmit={submit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{mode === "create" ? "Nytt projekt" : "Döp om projekt"}</DialogTitle>
              <DialogDescription>{mode === "create" ? "Ge projektet ett namn, till exempel Arbete eller Privat." : "Det nya namnet syns för alla i projektet."}</DialogDescription>
            </DialogHeader>
            <label className="block text-sm">
              <span className="sr-only">Projektnamn</span>
              <input autoFocus aria-label="Projektnamn" value={name} onChange={(e) => setName(e.target.value)} maxLength={80}
                className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring" />
            </label>
            <DialogFooter>
              <button type="button" onClick={close} className="rounded-lg border px-3 py-2 text-sm">Avbryt</button>
              <button type="submit" disabled={!name.trim() || busy} className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">
                {mode === "create" ? "Skapa projekt" : "Spara"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={mode === "delete"} onOpenChange={(o) => !o && close()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Ta bort ”{workspace?.name}”?</DialogTitle>
            <DialogDescription>Detta raderas permanent och går inte att ångra:</DialogDescription>
          </DialogHeader>
          <ul className="list-disc space-y-1 pl-5 text-sm">{DELETED.map((d) => <li key={d}>{d}</li>)}</ul>
          <p className="text-sm text-muted-foreground">Dina privata anteckningar påverkas inte. Alla som är inbjudna till projektet förlorar åtkomsten direkt.</p>
          <DialogFooter>
            <button type="button" onClick={close} className="rounded-lg border px-3 py-2 text-sm">Avbryt</button>
            <button type="button" disabled={busy} onClick={() => run(deleteWorkspace)} className="rounded-lg bg-destructive px-3 py-2 text-sm font-medium text-destructive-foreground disabled:opacity-50">Ta bort projektet</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={mode === "last"} onOpenChange={(o) => !o && close()}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Det här är ditt enda projekt</DialogTitle>
            <DialogDescription>Ikoniska behöver minst ett projekt för dina mål, din tidslinje och din whiteboard. Skapa ett nytt projekt först, så kan du sedan ta bort det här.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <button type="button" onClick={close} className="rounded-lg border px-3 py-2 text-sm">Stäng</button>
            <button type="button" onClick={() => open("create")} className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground">Skapa nytt projekt</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
