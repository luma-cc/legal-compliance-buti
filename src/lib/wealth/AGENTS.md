# Wealth planning
- Seven `wealth_*` tables are read/written via the RLS browser client (allowlist); children cascade from `wealth_familias`, so deleting a family is one confirmed delete.
- Client personal/patrimonial data (LGPD): no export/CSV, no console logging, generic error messages (`ERRO_WEALTH`), only the id in the URL (`?abrir=`).
- Pure rules (FAM-NN code, age/minor in São Paulo date, class-conditional asset fields, validations) live in `wealth.ts`; DB checks/triggers mirror them so direct calls cannot bypass them.
- Fields autosave on blur via `CampoAuto`; class change goes through `ajustarClasse` to clear fields the DB check would reject.
- Tasks from a family/step use `FormTarefa` with `origem_tipo = 'familia'`; the step stores the created `tarefa_id` (FK on delete set null). No AI in this module.
- Part 2 (diagnosis, alerts, sharing, scenarios) is pure in `calculos.ts`, recomputed on every render and never stored; only premissas2 and accepted plan steps are written.
- VALIDAR (Marília): no descendants → CC 1.836–1.839 in `partilhar` (nearest ascendant degree; spouse 1/3 with 2 parents, else 1/2, regardless of regime; grandparents split by line; then spouse, then siblings with the collateral warning). Member registered = alive.
- VALIDAR (Marília): holding/offshore-owned assets leave the titular's inheritance and ITCMD and show as `estruturas`; alert when no titular `participacao` asset is registered.
- VALIDAR (Marília): holding scenario notary base = only the titular's real estate with the same ×0,5 adjustment for common assets (or universal regime).
