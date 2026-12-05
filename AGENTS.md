<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Planner data (goals, events, reflections) lives in Lovable Cloud tables scoped per user via RLS; all planner pages sit under `src/routes/_authenticated/` so sign-in gates them.
- New accounts get example data from a database trigger on signup, never from client code, so seeding happens exactly once.
- Keep auth-event navigation in the root subscriber and defer router/query work until after the auth callback returns, because route guards re-read auth and can deadlock on the session lock; preserve the integration-managed protected gate.

- Personal title lives in profiles.personal_title (own-row RLS only); it is never shown to teammates and never alters workspace_members.title/role, because personal titles must stay separate from project titles and permissions.
- Private budget lives in public.budget_items (own-row RLS, never workspace-scoped); rows with month IS NULL are the base budget, month/year/actual rows are per-month actuals matched to base rows by section+label, so budgets stay invisible to teammates and share links.
