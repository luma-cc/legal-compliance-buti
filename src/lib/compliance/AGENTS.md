# Compliance
- Fase 1 tables `compliance_*` are read/written via the RLS browser client (allowlist like other modules); pure rules (occurrence/policy status, next-deadline suggestion, similarity, pendências, .ics) live in `compliance.ts` so tests stay deterministic; status is computed, never stored.
- Responsáveis are roles (`compliance_papeis`) mapped to e-mails; no personal data in Compliance rows.
- Finalizing is enforced by the DB trigger too (cumprido required; motivo when not cumprido); the next occurrence is created only after the user confirms, since prazo rules are free text.
- Business line is the `frente` column (gestora/mfo/assessoria/correspondente → Asset/MFO/BTAI/BTA); Agenda tabs filter by it, the company stays in the *_empresas links and `FRENTES.sigla` only suggests it (Asset and MFO are both BGI).
- Periodicidade 'a_definir' never suggests a next deadline and raises a 'sem periodicidade' pendência.
- Pendências use origem_tipo 'obrigacao'/'politica' with stable keys and feed Visão geral and Tarefas through `itensAtencao`.
- Evidence/policy files are URL fields: the Contratos SharePoint connector has no file picker.
