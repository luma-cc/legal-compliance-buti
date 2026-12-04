import { diasEntre } from "@/lib/societario/datas-sp";
import { documentosContados, indicadores as indicadoresContratos, situacaoContrato, type DadosContratos, indexar as indexarContratos } from "@/lib/contratos/contratos";
import { contadoresProcuracoes, situacaoProcuracao, type DadosProcuracoes } from "@/lib/societario/procuracoes";
import { contadoresAgenda, concluido, filtrarAgenda, type DadosAgenda } from "@/lib/societario/agenda";
import { indexar as indexarProcessos, indicadores as indicadoresProcessos, type DadosProcessos } from "@/lib/processos/processos";
import { indicadoresCompliance, pendenciasCompliance, type DadosCompliance } from "@/lib/compliance/compliance";

/** Visão geral is read-only: it only combines each module's own computed rules. */
export type TipoAtencao = "contrato" | "procuracao" | "agenda" | "processo" | "obrigacao" | "politica";
export const TIPOS_ATENCAO: { id: TipoAtencao; rotulo: string }[] = [
  { id: "contrato", rotulo: "Contrato" }, { id: "procuracao", rotulo: "Procuração" },
  { id: "agenda", rotulo: "Agenda" }, { id: "processo", rotulo: "Processo" },
  { id: "obrigacao", rotulo: "Obrigação" }, { id: "politica", rotulo: "Política" },
];

/** "Abrir" always goes to the item's own record through ?abrir=<id>; no names ever go in the URL. */
export type Destino =
  | { to: "/legal/contratos/todos"; search: { abrir: string } }
  | { to: "/legal/societario/procuracoes"; search: { abrir: string; aba?: string } }
  | { to: "/legal/societario/agenda-societaria"; search: { abrir: string } }
  | { to: "/legal/contencioso/processos"; search: { abrir: string } }
  | { to: "/legal/visao-geral/tarefas"; search: { abrir: string } }
  | { to: "/legal/wealth-planning/familias"; search: { abrir: string } }
  | { to: "/legal/compliance/agenda-regulatoria"; search: { abrir: string } }
  | { to: "/legal/compliance/politicas-e-normativos"; search: { abrir: string } };

export function destinoDe(tipo: TipoAtencao | "tarefa" | "familia", id: string, extra?: { aba?: string | null }): Destino {
  switch (tipo) {
    case "contrato": return { to: "/legal/contratos/todos", search: { abrir: id } };
    case "procuracao": return { to: "/legal/societario/procuracoes", search: { abrir: id, ...(extra?.aba ? { aba: extra.aba } : {}) } };
    case "agenda": return { to: "/legal/societario/agenda-societaria", search: { abrir: id } };
    case "processo": return { to: "/legal/contencioso/processos", search: { abrir: id } };
    case "tarefa": return { to: "/legal/visao-geral/tarefas", search: { abrir: id } };
    case "familia": return { to: "/legal/wealth-planning/familias", search: { abrir: id } };
    case "obrigacao": return { to: "/legal/compliance/agenda-regulatoria", search: { abrir: id } };
    case "politica": return { to: "/legal/compliance/politicas-e-normativos", search: { abrir: id } };
  }
}

export interface ItemAtencao {
  /** Stable key of the automatic pendência; also stored as tarefas.origem_chave. */
  chave: string; tipo: TipoAtencao; descricao: string; empresas: string[]; data: string; dias: number; destino: Destino;
  origemId: string;
}

export interface DadosVisaoGeral {
  contratos?: DadosContratos | undefined; procuracoes?: DadosProcuracoes | undefined;
  agenda?: DadosAgenda | undefined; processos?: DadosProcessos | undefined; compliance?: DadosCompliance | undefined;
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
      const destino = destinoDe("contrato", c.id);
      add({ chave: `contrato:${c.id}:vencimento`, tipo: "contrato", descricao: `${c.contraparte} — vencimento`, empresas, data: s.fimPeriodo, destino, origemId: c.id });
      if (s.denunciarAte) add({ chave: `contrato:${c.id}:denuncia`, tipo: "contrato", descricao: `${c.contraparte} — denunciar até`, empresas, data: s.denunciarAte, destino, origemId: c.id });
    }
  }
  if (d.procuracoes) {
    for (const p of d.procuracoes.procuracoes) {
      const sit = situacaoProcuracao(p, hoje);
      if ((sit !== "Vencida" && sit !== "A vencer") || !p.validade) continue;
      add({
        chave: `procuracao:${p.id}:validade`, tipo: "procuracao", origemId: p.id, descricao: `${p.outorgante ?? "—"} → ${p.outorgado ?? "—"}`,
        empresas: p.sigla_outorgante ? [p.sigla_outorgante] : [], data: p.validade,
        destino: destinoDe("procuracao", p.id, { aba: p.direcao }),
      });
    }
  }
  if (d.agenda) {
    const sigla = new Map(d.agenda.sociedades.map((s) => [s.id, s.sigla]));
    for (const c of filtrarAgenda(d.agenda.compromissos, d.agenda.sociedades, {})) {
      if (concluido(c) || !c.data) continue;
      add({
        chave: `agenda:${c.id}:data`, tipo: "agenda", origemId: c.id, descricao: c.titulo ?? "Compromisso", empresas: c.sociedade_id && sigla.get(c.sociedade_id) ? [sigla.get(c.sociedade_id)!] : [],
        data: c.data, destino: destinoDe("agenda", c.id),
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
        add({ chave: `processo:${p.id}:prazo:${z.id}`, tipo: "processo", origemId: p.id, descricao: `${p.titulo} — ${z.descricao ?? "prazo"}`, empresas, data: z.data, destino: destinoDe("processo", p.id) });
      }
    }
  }
  if (d.compliance) {
    for (const x of pendenciasCompliance(d.compliance, hoje)) {
      add({ chave: x.chave, tipo: x.tipo, origemId: x.origemId, descricao: x.descricao, empresas: x.empresas, data: x.data, destino: destinoDe(x.tipo, x.origemId) });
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
export interface FiltrosAtencao { tipos?: string[] | undefined; empresa?: string | undefined; janela?: Janela | undefined }

export function filtrarAtencao<T extends Pick<ItemAtencao, "dias" | "empresas"> & { tipo: string }>(itens: T[], f: FiltrosAtencao): T[] {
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
  const compliance = d.compliance ? indicadoresCompliance(d.compliance, hoje) : null;
  return { contratos, procuracoes, agenda, processos, compliance };
}
