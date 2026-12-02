# Processos
- Processos (Contencioso) reads/writes its five tables via the RLS browser client; pure rules (CNJ tribunal/DV, next deadline, five computed alerts, filters, provável sum, CSV without andamento text) live in `src/lib/processos/processos.ts`; alerts are never stored, closing only changes status, and deleting a processo relies on DB ON DELETE CASCADE.
