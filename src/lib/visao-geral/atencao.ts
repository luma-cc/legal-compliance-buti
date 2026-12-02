import { diasEntre } from "@/lib/societario/datas-sp";
import { documentosContados, indicadores as indicadoresContratos, situacaoContrato, type DadosContratos, indexar as indexarContratos } from "@/lib/contratos/contratos";
import { contadoresProcuracoes, situacaoProcuracao, type DadosProcuracoes } from "@/lib/societario/procuracoes";
import { contadoresAgenda, concluido, filtrarAgenda, type DadosAgenda } from "@/lib/societario/agenda";
import { indexar as indexarProcessos, indicadores as indicadoresProcessos, type DadosProcessos } from "@/lib/processos/processos";

/** Visão geral is read-only: it only combines each module's own computed rules. */
export type TipoAtencao = "contrato" | "procuracao" | "agenda" | "processo";
export const TIPOS_ATENCAO: { id: TipoAtencao; rotulo: string }[] = [
  { id: "contrato", rotulo: "Contrato" }, { id: "procuracao", rotulo: "Procuração" },
  { id: "agenda", rotulo: "Agenda" }, { id: "processo", rotulo: "Processo" },
];

export type Destino =
  | { to: "/legal/contratos/todos"; search: { busca?: string; empresa?: string } }
  | { to: "/legal/societario/procuracoes"; search: { aba?: string; texto?: string; situacao?: string } }
  | { to: "/legal/societario/agenda-societaria"; search: { texto?: string } }
  | { to: "/legal/contencioso/processos"; search: { busca?: string } };

export interface ItemAtencao {
  chave: string; tipo: TipoAtencao; descricao: string; empresas: string[]; data: string; dias: number; destino: Destino;
}

export interface DadosVisaoGeral {
  contratos?: DadosContratos | undefined; procuracoes?: DadosProcuracoes | undefined;
  agenda?: DadosAgenda | undefined; processos?: DadosProcessos | undefined;
}

const STATUS_CONTRATO_FORA = new Set(["Encerrado", "Em negociação", "Suspenso", "A confirmar"]);

export function itensAtencao(d: DadosVisaoGeral, hoje: string): ItemAtencao[] {
  const r: ItemAtencao[] = [];
  const add = (x: Omit<ItemAtencao, "dias">) => r.push({ ...x, dias: diasEntre(hoje, x.data) });

  if (d.contratos) {
    const ix = indexarContratos(d.contratos);
    for (const c of d.contratos.contratos) {
      const s = situacaoContrato(c, hoje);
      if (STATUS_CONTRATO_FORA.has(s.status) || !s.fimPeriodo) continue;
      const empresas = (ix.empresasPor.get(c.id) ?? []).map((id) => ix.sociedadePor.get(id)?.sigla ?? "").filter(Boolean);
      // Personal-data contracts (MFO) link by company, keeping the counterparty name out of the URL.
      const destino: Destino = c.dado_pessoal
        ? { to: "/legal/contratos/todos", search: { empresa: ix.empresasPor.get(c.id)?.[0] ?? "" } }
        : { to: "/legal/contratos/todos", search: { busca: c.contraparte } };
      add({ chave: `c-${c.id}-fim`, tipo: "contrato", descricao: `${c.contraparte} — vencimento`, empresas, data: s.fimPeriodo, destino });
      if (s.denunciarAte) add({ chave: `c-${c.id}-den`, tipo: "contrato", descricao: `${c.contraparte} — denunciar até`, empresas, data: s.denunciarAte, destino });
    }
  }
  if (d.procuracoes) {
    for (const p of d.procuracoes.procuracoes) {
      const sit = situacaoProcuracao(p, hoje);
      if ((sit !== "Vencida" && sit !== "A vencer") || !p.validade) continue;
      add({
        chave: `p-${p.id}`, tipo: "procuracao", descricao: `${p.outorgante ?? "—"} → ${p.outorgado ?? "—"}`,
        empresas: p.sigla_outorgante ? [p.sigla_outorgante] : [], data: p.validade,
        destino: { to: "/legal/societario/procuracoes", search: { ...(p.direcao ? { aba: p.direcao } : {}), situacao: sit, ...(p.outorgado ? { texto: p.outorgado } : {}) } },
      });
    }
  }
  if (d.agenda) {
    const sigla = new Map(d.agenda.sociedades.map((s) => [s.id, s.sigla]));
    for (const c of filtrarAgenda(d.agenda.compromissos, d.agenda.sociedades, {})) {
      if (concluido(c) || !c.data) continue;
      add({
        chave: `a-${c.id}`, tipo: "agenda", descricao: c.titulo ?? "Compromisso", empresas: c.sociedade_id && sigla.get(c.sociedade_id) ? [sigla.get(c.sociedade_id)!] : [],
        data: c.data, destino: { to: "/legal/societario/agenda-societaria", search: { texto: c.codigo ?? c.titulo ?? "" } },
      });
    }
  }
  if (d.processos) {
    const ix = indexarProcessos(d.processos);
    for (const p of d.processos.processos) {
      if (p.status === "encerrado") continue;
      const empresas = (ix.empresasPor.get(p.id) ?? []).map((id) => ix.siglaPor.get(id) ?? "").filter(Boolean);
      for (const z of ix.prazosPor.get(p.id) ?? []) {
        if (z.cumprido_em) continue;
        add({ chave: `z-${z.id}`, tipo: "processo", descricao: `${p.titulo} — ${z.descricao ?? "prazo"}`, empresas, data: z.data, destino: { to: "/legal/contencioso/processos", search: { busca: p.numero ?? p.titulo } } });
      }
    }
  }
  return ordenarAtencao(r);
}

/** Overdue first (most overdue on top), then nearest date. */
export function ordenarAtencao(itens: ItemAtencao[]): ItemAtencao[] {
  return [...itens].sort((a, b) => Number(a.dias >= 0) - Number(b.dias >= 0) || a.data.localeCompare(b.data) || a.descricao.localeCompare(b.descricao, "pt-BR"));
}

export type Janela = "vencidos" | "30" | "60" | "90";
export const JANELAS: { id: Janela; rotulo: string }[] = [
  { id: "vencidos", rotulo: "Somente vencidos" }, { id: "30", rotulo: "30 dias" }, { id: "60", rotulo: "60 dias" }, { id: "90", rotulo: "90 dias" },
];
export interface FiltrosAtencao { tipos?: TipoAtencao[] | undefined; empresa?: string | undefined; janela?: Janela | undefined }

export function filtrarAtencao(itens: ItemAtencao[], f: FiltrosAtencao): ItemAtencao[] {
  const janela = f.janela ?? "60";
  const limite = janela === "vencidos" ? -1 : Number(janela);
  return itens.filter((x) => {
    if (x.dias > limite) return false;
    if (f.tipos?.length && !f.tipos.includes(x.tipo)) return false;
    if (f.empresa && !x.empresas.includes(f.empresa)) return false;
    return true;
  });
}

export const POR_PAGINA = 30;
export const paginar = <T,>(xs: T[], pagina: number) => xs.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);

export function blocos(d: DadosVisaoGeral, hoje: string) {
  const contratos = d.contratos ? (() => {
    const ix = indexarContratos(d.contratos);
    const i = indicadoresContratos(d.contratos.contratos, ix, hoje);
    return { vencidos: i.vencidos, aVencer: i.aVencer, semDocumento: d.contratos.contratos.filter((c) => documentosContados(ix, c.id) === 0).length, revisar: i.revisar, aConfirmar: i.aConfirmar };
  })() : null;
  const procuracoes = d.procuracoes ? (() => { const c = contadoresProcuracoes(d.procuracoes.procuracoes, hoje); return { vencidas: c.vencidas, aVencer: c.aVencer }; })() : null;
  const agenda = d.agenda ? (() => { const c = contadoresAgenda(filtrarAgenda(d.agenda.compromissos, d.agenda.sociedades, {}), hoje); return { abertos: c.abertos, proximos30: c.proximos30 }; })() : null;
  const processos = d.processos ? indicadoresProcessos(d.processos.processos, indexarProcessos(d.processos), hoje) : null;
  return { contratos, procuracoes, agenda, processos };
}
