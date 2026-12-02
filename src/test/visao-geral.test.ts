import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { blocos, filtrarAtencao, itensAtencao, ordenarAtencao, paginar, type DadosVisaoGeral, type ItemAtencao } from "@/lib/visao-geral/atencao";

const HOJE = "2026-12-02";
const soc = [{ id: "s1", sigla: "BGI", nome: "BGI", cnpj: null, externa: false }, { id: "s2", sigla: "BTA", nome: "BTA", cnpj: null, externa: false }, { id: "sx", sigla: "EXT", nome: "Ext", cnpj: null, externa: true }];
const contrato = (id: string, o: Record<string, unknown>) => ({ id, contraparte: `Contraparte ${id}`, categoria: "fornecedor", status_manual: null, vencimento_tipo: "determinado", vencimento: null, renovacao: null, renovacao_meses: null, aviso_dias: null, dado_pessoal: false, revisar_motivo: null, ...o });

function dados(): DadosVisaoGeral {
  return {
    contratos: {
      contratos: [
        contrato("c-venc", { vencimento: "2026-11-02" }),
        contrato("c-enc", { vencimento: "2026-12-10", status_manual: "encerrado" }),
        contrato("c-40", { vencimento: "2027-01-11", revisar_motivo: "ver" }),
        contrato("c-sem", { vencimento: null }),
      ] as never,
      empresas: [{ contrato_id: "c-venc", sociedade_id: "s1" }, { contrato_id: "c-40", sociedade_id: "s2" }],
      aditivos: [], arquivos: [{ id: "a1", contrato_id: "c-venc", tipo: "contrato" }, { id: "a2", contrato_id: "c-40", tipo: "outro" }] as never, sociedades: soc,
    },
    procuracoes: { procuracoes: [
      { id: "p-av", status: "vigente", validade: "2026-12-22", validade_texto: null, sigla_outorgante: "BTA", outorgante: "BTA", outorgado: "X", direcao: "outorgadas" },
      { id: "p-long", status: "vigente", validade: "2027-12-01", validade_texto: null, sigla_outorgante: "BGI", outorgante: "BGI", outorgado: "Y", direcao: "outorgadas" },
      { id: "p-enc", status: "encerrada", validade: "2026-01-01", validade_texto: null, sigla_outorgante: "BGI", outorgante: "BGI", outorgado: "Z", direcao: "outorgadas" },
    ] as never, observacoes: [] },
    agenda: { compromissos: [
      { id: "ag1", titulo: "AGO", data: "2026-12-12", status: "aberto", sociedade_id: "s1", codigo: "A1" },
      { id: "ag2", titulo: "Feita", data: "2026-12-05", status: "concluido", sociedade_id: "s1", codigo: "A2" },
      { id: "ag3", titulo: "Externa", data: "2026-12-05", status: "aberto", sociedade_id: "sx", codigo: "A3" },
    ] as never, observacoes: [], sociedades: soc },
    processos: {
      processos: [{ id: "pr1", titulo: "Ação 1", status: "andamento", numero: null, risco: "provavel", valor_risco: 1000, abertura: "2026-11-30" }, { id: "pr2", titulo: "Encerrado", status: "encerrado", numero: null, risco: "provavel", valor_risco: 500, abertura: null }] as never,
      empresas: [{ processo_id: "pr1", sociedade_id: "s2" }],
      prazos: [
        { id: "z1", processo_id: "pr1", data: "2026-11-27", cumprido_em: null, descricao: "Contestação" },
        { id: "z2", processo_id: "pr1", data: "2026-12-03", cumprido_em: "2026-12-01", descricao: "Cumprido" },
        { id: "z3", processo_id: "pr2", data: "2026-12-04", cumprido_em: null, descricao: "De encerrado" },
      ] as never,
      andamentos: [], comentarios: [], sociedades: soc,
    },
  };
}

describe("Visão geral — lista de atenção", () => {
  const itens = itensAtencao(dados(), HOJE);
  const chaves = itens.map((x) => x.chave);
  it("vencidos primeiro, mais atrasado no topo, depois data mais próxima", () => {
    expect(chaves.slice(0, 2)).toEqual(["contrato:c-venc:vencimento", "processo:pr1:prazo:z1"]);
    const futuros = itens.filter((x) => x.dias >= 0).map((x) => x.data);
    expect(futuros).toEqual([...futuros].sort());
    expect(ordenarAtencao([{ chave: "b", dias: 5, data: "2026-12-07" }, { chave: "a", dias: -1, data: "2026-12-01" }] as ItemAtencao[]).map((x) => x.chave)).toEqual(["a", "b"]);
  });
  it("inclui e exclui cada fonte", () => {
    expect(chaves).not.toContain("contrato:c-enc:vencimento");
    expect(chaves).not.toContain("contrato:c-sem:vencimento");
    expect(chaves).toContain("procuracao:p-av:validade");
    expect(chaves).not.toContain("procuracao:p-enc:validade");
    expect(chaves).not.toContain("procuracao:p-long:validade");
    expect(chaves).toContain("agenda:ag1:data");
    expect(chaves).not.toContain("agenda:ag2:data");
    expect(chaves).not.toContain("agenda:ag3:data");
    expect(chaves).not.toContain("processo:pr1:prazo:z2");
    expect(chaves).not.toContain("processo:pr2:prazo:z3");
  });
  it("janela padrão 60, somente vencidos e 30 dias", () => {
    expect(filtrarAtencao(itens, {}).map((x) => x.chave)).toEqual(["contrato:c-venc:vencimento", "processo:pr1:prazo:z1", "agenda:ag1:data", "procuracao:p-av:validade", "contrato:c-40:vencimento"]);
    expect(filtrarAtencao(itens, { janela: "vencidos" }).every((x) => x.dias < 0)).toBe(true);
    expect(filtrarAtencao(itens, { janela: "30" }).map((x) => x.chave)).not.toContain("contrato:c-40:vencimento");
  });
  it("filtra por tipo e por empresa", () => {
    expect(filtrarAtencao(itens, { tipos: ["processo", "agenda"] }).map((x) => x.tipo)).toEqual(["processo", "agenda"]);
    expect(filtrarAtencao(itens, { empresa: "BTA" }).map((x) => x.chave)).toEqual(["processo:pr1:prazo:z1", "procuracao:p-av:validade", "contrato:c-40:vencimento"]);
  });
  it("pagina de 30 em 30", () => {
    const muitos = Array.from({ length: 65 }, (_, i) => i);
    expect(paginar(muitos, 1)).toHaveLength(30);
    expect(paginar(muitos, 3)).toEqual([60, 61, 62, 63, 64]);
  });
});

describe("Visão geral — blocos", () => {
  it("contadores dos quatro módulos", () => {
    const b = blocos(dados(), HOJE);
    expect(b.contratos).toEqual({ vencidos: 1, aVencer: 1, semDocumento: 3, revisar: 1, aConfirmar: 1 });
    expect(b.procuracoes).toEqual({ vencidas: 0, aVencer: 1 });
    expect(b.agenda).toEqual({ abertos: 1, proximos30: 1 });
    expect(b.processos).toMatchObject({ emAndamento: 1, prazoVencido: 1, riscoProvavel: 1000 });
  });
  it("não tem exportação", () => {
    const fonte = readFileSync("src/components/visao-geral/PainelVisaoGeral.tsx", "utf8") + readFileSync("src/lib/visao-geral/atencao.ts", "utf8");
    expect(fonte).not.toMatch(/csv|exportar|download|console\./i);
  });
});
