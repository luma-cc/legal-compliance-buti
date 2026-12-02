import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { AVISO_ABRIR, resolverAbrir } from "@/lib/abrir";
import { buscaContratos } from "@/lib/contratos/busca";
import { buscaProcessos } from "@/lib/processos/busca";
import { somaRiscoProvavel } from "@/lib/processos/processos";
import { destinoDe, type ItemAtencao } from "@/lib/visao-geral/atencao";
import {
  atencaoComTarefas, filtrarTarefas, indicadoresTarefas, ordenarTarefas, pendenciasSemTarefa, rascunhoDePendencia, semanaDe, type Tarefa,
} from "@/lib/tarefas/tarefas";

const HOJE = "2026-12-02"; // quarta-feira
const EU = "luanamarques@butiainvestimentos.com.br", ELA = "mariliacervio@butiainvestimentos.com.br";
const t = (id: string, o: Partial<Tarefa> = {}): Tarefa => ({
  id, titulo: `Tarefa ${id}`, descricao: null, responsavel_email: null, prazo: null, prioridade: "media", status: "aberta",
  origem_tipo: "manual", origem_id: null, origem_chave: null, concluida_em: null, criado_em: "2026-11-01T12:00:00Z", criado_por: null, atualizado_em: "2026-11-01T12:00:00Z", ...o,
});
const pend = (chave: string, data: string, o: Partial<ItemAtencao> = {}): ItemAtencao => ({
  chave, tipo: "processo", descricao: `Pendência ${chave}`, empresas: ["BGI"], data, dias: 0, destino: destinoDe("processo", "pr1"), origemId: "pr1", ...o,
});

describe("?abrir= nas quatro telas", () => {
  const ids = ["a", "b"];
  it("id válido abre a ficha", () => expect(resolverAbrir("a", ids)).toBe("encontrado"));
  it("id inválido mostra a lista com aviso", () => { expect(resolverAbrir("zzz", ids)).toBe("ausente"); expect(AVISO_ABRIR).toMatch(/não foi encontrado/); });
  it("sem acesso (linha escondida pela RLS) é tratado como ausente", () => expect(resolverAbrir("b", ["a"])).toBe("ausente"));
  it("sem parâmetro não faz nada", () => expect(resolverAbrir(undefined, ids)).toBe("nenhum"));
  it("Contratos e Processos aceitam o parâmetro", () => {
    expect(buscaContratos.parse({ abrir: "x" }).abrir).toBe("x");
    expect(buscaProcessos.parse({ abrir: "y" }).abrir).toBe("y");
  });
  it("Procurações e Agenda aceitam o parâmetro", () => {
    for (const f of ["societario.procuracoes", "societario.agenda-societaria"]) expect(readFileSync(`src/routes/_authenticated/legal/${f}.tsx`, "utf8")).toMatch(/abrir: fallback/);
  });
  it("links da Visão geral usam só o id, nunca nomes", () => {
    expect(destinoDe("contrato", "c1")).toEqual({ to: "/legal/contratos/todos", search: { abrir: "c1" } });
    expect(destinoDe("procuracao", "p1", { aba: "recebida" })).toEqual({ to: "/legal/societario/procuracoes", search: { abrir: "p1", aba: "recebida" } });
    expect(destinoDe("agenda", "g1").search).toEqual({ abrir: "g1" });
    expect(destinoDe("processo", "z1").search).toEqual({ abrir: "z1" });
  });
});

describe("Risco provável", () => {
  it("soma só processos não encerrados", () => {
    expect(somaRiscoProvavel([{ risco: "provavel", valor_risco: 1000, status: "andamento" }, { risco: "provavel", valor_risco: 500, status: "encerrado" }, { risco: "possivel", valor_risco: 99, status: "andamento" }])).toBe(1000);
  });
});

describe("Tarefas a partir de pendências", () => {
  const p1 = pend("processo:pr1:prazo:z1", "2026-12-05");
  const p2 = pend("agenda:ag1:data", "2026-12-10", { tipo: "agenda", origemId: "ag1" });
  it("rascunho preenche título, prazo e origem", () => {
    expect(rascunhoDePendencia(p1)).toEqual({ titulo: p1.descricao, prazo: "2026-12-05", origem_tipo: "processo", origem_id: "pr1", origem_chave: "processo:pr1:prazo:z1" });
  });
  it("pendência com tarefa aberta sai da lista automática", () => {
    expect(pendenciasSemTarefa([p1, p2], [t("1", { origem_chave: p1.chave })]).map((x) => x.chave)).toEqual([p2.chave]);
    expect(pendenciasSemTarefa([p1], [t("1", { origem_chave: p1.chave, status: "em_andamento" })])).toEqual([]);
  });
  it("volta a aparecer quando a tarefa é concluída ou cancelada", () => {
    expect(pendenciasSemTarefa([p1], [t("1", { origem_chave: p1.chave, status: "concluida" })])).toHaveLength(1);
    expect(pendenciasSemTarefa([p1], [t("1", { origem_chave: p1.chave, status: "cancelada" })])).toHaveLength(1);
  });
});

describe("Lista de tarefas", () => {
  const ts = [
    t("venc", { prazo: "2026-11-30", responsavel_email: EU, prioridade: "alta", titulo: "Renovar seguro" }),
    t("sem", { prazo: "2026-12-06", responsavel_email: ELA, origem_tipo: "contrato", origem_id: "c1", origem_chave: "contrato:c1:vencimento" }),
    t("longe", { prazo: "2027-02-01", responsavel_email: EU, descricao: "Conferir ata" }),
    t("semprazo"),
    t("feita", { status: "concluida", prazo: "2026-11-01", concluida_em: "2026-12-01T15:00:00Z" }),
    t("feitaAntes", { status: "concluida", concluida_em: "2026-11-30T23:30:00Z" }),
    t("canc", { status: "cancelada", prazo: "2026-11-01" }),
  ];
  const ids = (f: Parameters<typeof filtrarTarefas>[1]) => filtrarTarefas(ts, f, HOJE, EU).map((x) => x.id);
  it("ordena abertas pelo prazo mais próximo; concluídas e canceladas no fim", () => {
    expect(ordenarTarefas(ts).map((x) => x.id)).toEqual(["venc", "sem", "longe", "semprazo", "canc", "feita", "feitaAntes"]);
  });
  it("filtros por status, responsável, prioridade, origem, prazo e busca", () => {
    expect(ids({ status: "concluida" })).toEqual(["feita", "feitaAntes"]);
    expect(ids({ responsavel: ELA })).toEqual(["sem"]);
    expect(ids({ prioridade: "alta" })).toEqual(["venc"]);
    expect(ids({ origem: "contrato" })).toEqual(["sem"]);
    expect(ids({ janela: "vencidas" })).toEqual(["venc", "feita", "canc"]);
    expect(ids({ janela: "7" })).toEqual(["sem"]);
    expect(ids({ janela: "sem" })).toEqual(["semprazo", "feitaAntes"]);
    expect(ids({ busca: "ATA" })).toEqual(["longe"]);
  });
  it("Só minhas = responsável é o usuário logado", () => {
    expect(ids({ minhas: true })).toEqual(["venc", "longe"]);
    expect(filtrarTarefas(ts, { minhas: true }, HOJE, null)).toEqual([]);
  });
  it("indicadores", () => {
    expect(semanaDe(HOJE)).toEqual({ inicio: "2026-11-30", fim: "2026-12-06" });
    // feitaAntes: 30/11 23:30 UTC é 30/11 em São Paulo, mês anterior
    expect(indicadoresTarefas(ts, HOJE, EU)).toEqual({ abertas: 4, vencidas: 1, semana: 2, concluidasMes: 1, minhasAbertas: 2 });
  });
});

describe("Tarefas na Visão geral", () => {
  it("inclui manuais abertas com prazo e marca pendências com tarefa, sem duplicar", () => {
    const p1 = pend("processo:pr1:prazo:z1", "2026-12-05", { dias: 3 });
    const lista = atencaoComTarefas([p1], [
      t("m1", { prazo: "2026-12-01" }), t("m2"), t("m3", { prazo: "2026-12-03", status: "concluida" }),
      t("dePend", { prazo: "2026-12-04", origem_tipo: "processo", origem_id: "pr1", origem_chave: p1.chave }),
    ], HOJE);
    expect(lista.map((x) => [x.chave, x.tipo, !!x.comTarefa])).toEqual([["tarefa:m1", "tarefa", false], [p1.chave, "processo", true]]);
    expect(lista[0]!.destino).toEqual({ to: "/legal/visao-geral/tarefas", search: { abrir: "m1" } });
  });
  it("sem IA nem log de texto", () => {
    const f = readFileSync("src/lib/tarefas/tarefas.ts", "utf8") + readFileSync("src/components/tarefas/Tarefas.tsx", "utf8");
    expect(f).not.toMatch(/ai-gateway|console\.|csv/i);
  });
});
