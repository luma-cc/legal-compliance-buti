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

- Home and sidebar render the same ordered recursive menu from `src/config/menuLegal.ts` and `menuCompliance.ts`; one configuration preserves their hierarchy and destinations.
- Legal destinations use explicit leaf files in `src/routes/_authenticated/legal/` and shared typed literals in `src/config/rotas.ts`; file-based routing keeps every navigation target valid without changing URLs.
- Placeholder pages share `src/components/EmConstrucao.tsx` and each leaf defines its own metadata; this preserves consistent presentation without introducing data or integrations.
- MFO uses an un-nested leaf route alongside its Clientes leaf; neither content page can obscure the other.
- Keep all app content, including the single `/` index, under `_authenticated`; its client-only gate checks verified identity and the database allowlist before rendering the unchanged app frame.
- Private server functions must use `requireAuthorizedUser` from `src/lib/auth/authorized-middleware.ts`, not auth alone; RLS and server-side authorization must protect direct calls too.
- Keep one root auth subscriber and preserve the generated bearer attacher in `src/start.ts`; ordered sign-out cancels and clears queries before clearing the session and replacing history.
- `usuarios_autorizados` is a manager-controlled allowlist with no app writes; its `perfil` is descriptive, never a permission source, preventing self-authorization without another role table.
- New public app tables receive a restrictive allowlist policy and enabled RLS through the database event trigger; migrations must also grant appropriate authenticated access and add narrower permissive policies, never disable or bypass the baseline.
- Contratos sociais reads/writes its four tables from the browser client under `_authenticated` (RLS enforces the allowlist); shared helpers and query key live in `src/lib/societario/contratos-sociais.ts`, so every form invalidates one cache entry.
- `proteger_novas_tabelas()` must stay idempotent (skip existing baseline policy) because one migration can report the same table several times.
- SharePoint verification writes only to our DB (sharepoint_arquivos, and arquivo_nome/url/uri of matched atos); Graph stays GET-only. Rules live in `src/lib/societario/sharepoint.ts` so they are unit-tested apart from I/O.
- Link a new SharePoint file to an act through the authorized SECURITY INVOKER database function; one transaction validates the society and updates both records without partial links.

- Signed SharePoint copies use an optional act foreign key and a partial unique index; an authorized SECURITY INVOKER function validates and changes links atomically so one act keeps one signed copy without changing its main document.
- AI reading of SharePoint PDFs uses `@lovable.dev/ai-gateway` server-side only (`lerArquivoSocietario`), with pure rules in `src/lib/societario/leitura-ia.ts`; the model never writes records: every decision goes through the authorized SECURITY INVOKER `decidir_leitura_ia` so act creation, file status and review status change atomically.
- Files missing from SharePoint that are not linked to an act become `removido` (kept for history); timeline order follows `sociedades.ordenacao_atos` via `ordenarAtos`.
- Timeline editing reuses `FormAto` with an explicit act and writes only its editable fields through the RLS browser client; linked document metadata stays untouched and cache invalidation reapplies society-specific ordering.
- Organograma reads persisted node coordinates with paginated RLS browser queries; `organograma-posicoes.ts` resolves missing nodes and the confirmed template, while screen and A4 SVG share content-sized cards, cumulative layer heights with decimal interpolation, destination ports and obstacle routing in `organograma-visual.ts` and `organograma-canais.ts`; only the authorized position editor writes coordinates, keeping ownership calculations unchanged.
- Abbreviated shareholder names affect diagram presentation only; identity keys and detail panels retain original names so saved coordinates survive display-name changes.
- Consolidate shareholders through `consolidarSocios` in `organograma.ts` for graph, cards, printing and contract details; retain original members and calculate percentages before rounding against original company quotas so presentation never changes ownership data.
- Organograma drag editing keeps a local undo history and converts pixels to layer/column units (0.1 grid) via `organograma-arraste.ts` using `passoX`/`ysCamadas` frozen at drag start; nothing is written until Salvar, and the DB trigger stamps `atualizado_em`/`atualizado_por`, so positions stay mode-independent and authorship can't be spoofed.
- Organograma finishing (`organograma-visual.ts`): stacked cards get ≥20 px drawing gap, base exits of one card get ordered stems and own lanes ≥12 px apart, vertical lanes stay ≥24 px from intermediate cards — post-processing adjusts drawing coordinates only, never saved positions.
- PDF scale comes from `escalaFolhaOrganograma` (fixed 277×173 mm drawing area between fixed-height header/footer); it scales up or down with proportion and reports the smallest font in pt so the 7 pt floor is checkable.
- Agenda societária and Procurações read/write via the RLS browser client; pure rules (prazo groups, next annual occurrence, computed procuração situation) live in `src/lib/societario/agenda.ts`/`procuracoes.ts` and dates compare with `hojeSP()` (America/Sao_Paulo) so tests stay deterministic; computed situation never overwrites stored status.
- Contratos module reads/writes its four tables via the RLS browser client; pure rules (computed status, renewal cycles, "denunciar até", filters, CSV) live in `src/lib/contratos/contratos.ts` so tests stay deterministic; status is computed on screen and never stored.
- Contract errors shown to users are generic and never echo DB text, because contracts hold personal client data (LGPD); CSV hides personal fields of `dado_pessoal` contracts unless the user confirms inclusion.
- Keep Phase 2 rules in src/lib/contratos/AGENTS.md for isolated document workflows.
- Processos rules live in src/lib/processos/AGENTS.md.
