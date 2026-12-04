# Compliance
- Fase 1 tables `compliance_*` are read/written via the RLS browser client (allowlist like other modules); pure rules (occurrence/policy status, next-deadline suggestion, similarity, pendências, .ics) live in `compliance.ts` so tests stay deterministic; status is computed, never stored.
- Responsáveis are roles (`compliance_papeis`) mapped to e-mails; no personal data in Compliance rows.
- Finalizing is enforced by the DB trigger too (cumprido required; motivo when not cumprido); the next occurrence is created only after the user confirms, since prazo rules are free text.
- Frente tabs map to society siglas in `FRENTES` (MFO uses BGI).
- Pendências use origem_tipo 'obrigacao'/'politica' with stable keys and feed Visão geral and Tarefas through `itensAtencao`.
- Evidence/policy files are URL fields: the Contratos SharePoint connector has no file picker.
