import { Badge } from "@/components/ui/badge";
import type { StatusContrato } from "@/lib/contratos/contratos";

const COR: Record<StatusContrato, string> = {
  Ativo: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  "A vencer": "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  Vencido: "bg-destructive text-destructive-foreground",
  "Renovado (automático)": "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
  "A confirmar": "bg-muted text-muted-foreground",
  "Em negociação": "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200",
  Suspenso: "bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-200",
  Encerrado: "bg-muted text-muted-foreground line-through",
};
export function SeloStatus({ status }: { status: StatusContrato }) {
  return <Badge variant="outline" className={`border-transparent ${COR[status]}`}>{status}</Badge>;
}
export function SeloDadoPessoal() {
  return <Badge variant="outline" className="border-amber-400 text-amber-700 dark:text-amber-300">Dado pessoal</Badge>;
}
export const ROTULO_COMPLIANCE: Record<string, string> = { sim: "Aprovado", pendente: "Pendente", nao: "Não aprovado" };
export const ROTULO_RENOVACAO: Record<string, string> = { automatica: "Automática", nao: "Não renova", prazo: "Por prazo", nao_aplica: "Não se aplica" };
export const ROTULO_RISCO: Record<string, string> = { baixo: "Baixo", medio: "Médio", alto: "Alto" };
