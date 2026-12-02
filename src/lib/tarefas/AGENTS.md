# Tarefas
- `tarefas` is read/written via the RLS browser client; DB trigger `carimbar_tarefa` stamps criado_por/atualizado_em/concluida_em and rejects responsáveis outside usuarios_autorizados, so the client cannot spoof them.
- Responsável options come from SECURITY DEFINER `listar_responsaveis()` (email+nome only); the allowlist table itself stays own-row readable.
- Automatic pendências are `itensAtencao` from visao-geral (never duplicated); `origem_chave` = pendência `chave`, and only open tasks (aberta/em_andamento) hide a pendência.
- No export, e-mail, recurrence, attachments or logging of task text.
- Deep links use `?abrir=<id>` via `useAbrirFicha` (`src/lib/abrir.ts`) on Contratos, Processos, Procurações, Agenda, Tarefas; RLS makes missing and no-access identical, and ids keep names (LGPD) out of URLs.
