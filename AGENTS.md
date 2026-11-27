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
- Legal destinations use explicit leaf files in `src/routes/legal/` and shared typed literals in `src/config/rotas.ts`; file-based routing keeps every navigation target valid.
- Placeholder pages share `src/components/EmConstrucao.tsx` and each leaf defines its own metadata; this preserves consistent presentation without introducing data or integrations.
- MFO uses an un-nested leaf route alongside its Clientes leaf; neither content page can obscure the other.
