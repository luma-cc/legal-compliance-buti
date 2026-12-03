import type React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ListaFamilias } from "@/components/wealth/ListaFamilias";
import { GuiaEstudo, AVISO_TEMA } from "@/components/wealth/GuiaEstudo";
import { CHAVE_WEALTH, type DadosWealth } from "@/lib/wealth/wealth";
import { CHAVE_GUIA, CHAVE_TEXTOS, definirModoEstudo, type MapaTextos, type TemaGuia } from "@/lib/wealth/textos";
import { CHAVE_TAREFAS } from "@/lib/tarefas/tarefas";

const { escritas, from } = vi.hoisted(() => ({ escritas: [] as unknown[][], from: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from } }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ children, search }: { children: React.ReactNode; search?: { tema?: string } }) => <a href={`/guia?tema=${search?.tema ?? ""}`}>{children}</a> }));

const dados = (): DadosWealth => ({
  familias: [{ id: "f1", codigo: "FAM-01", nome: "Família Teste", responsavel: "Equipe", exemplo: false, titular_regime: "parcial", titular_uf: "SP", premissas: { honorarios: 6, custas: 1.5 }, aliquotas: { SP: 4 }, premissas2: {} } as never],
  membros: [{ id: "m1", familia_id: "f1", nome: "Ana", parentesco: "conjuge", nascimento: "1980-01-01", incapaz: false, ordem: 1 }],
  bens: [{ id: "b1", familia_id: "f1", descricao: "Apto", classe: "imovel", titularidade: "titular", comunicacao: "particular", valor: 1000000, data_base: null, uf: "SP", pendencia: "averbação", acordo_socios: null, beneficiarios: null, ordem: 1 }],
  dividas: [], estruturas: [], eventos: [], plano: [],
});
const textos: MapaTextos = new Map([
  ["estudar.titular", { texto: "Regime de bens", nivel: null, tema_codigo: "regimes" }],
  ["estudar.diagnostico", { texto: "Concorrência", nivel: null, tema_codigo: "concorrencia" }],
  ["alerta.pendencia_registral", { texto: "{n} imóvel com pendência", nivel: "critico", tema_codigo: "registro" }],
]);
const temas: TemaGuia[] = [
  { id: "t1", codigo: "regimes", ordem: 1, titulo: "Regimes de bens", resumo: "Resumo R", base_legal: "CC 1.639", explicacao: "Exp", pergunta: "Qual regime?", resposta: "Parcial", revisado_em: null, atualizado_em: "", atualizado_por: null },
  { id: "t2", codigo: "registro", ordem: 2, titulo: "Registro de imóveis", resumo: null, base_legal: null, explicacao: null, pergunta: null, resposta: null, revisado_em: "2026-11-01", atualizado_em: "", atualizado_por: null },
];
function cliente() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  qc.setQueryData(CHAVE_WEALTH, dados()); qc.setQueryData(CHAVE_TEXTOS, textos); qc.setQueryData(CHAVE_GUIA, temas);
  qc.setQueryData(CHAVE_TAREFAS, { tarefas: [], responsaveis: [], usuarioEmail: null });
  from.mockImplementation((t: string) => ({ update: (v: unknown) => ({ eq: async (_c: string, id: string) => { escritas.push(["update", t, v, id]); return { error: null }; } }) }));
  return qc;
}
const ficha = () => render(<QueryClientProvider client={cliente()}><ListaFamilias abrir="f1" /></QueryClientProvider>);
const aba = async (nome: string) => fireEvent.mouseDown(await screen.findByRole("tab", { name: nome }), { button: 0 });

describe("modo estudo", () => {
  afterEach(() => { cleanup(); escritas.length = 0; act(() => definirModoEstudo(true)); });

  it("vem ligado e mostra quadros e links para o guia", async () => {
    ficha();
    const caixa = await screen.findByRole("checkbox", { name: "Modo estudo" });
    expect((caixa as HTMLInputElement).checked).toBe(true);
    const q = screen.getByTestId("estudar-estudar.titular");
    expect(q.textContent).toContain("Para estudar: Regime de bens");
    expect(within(q).getByRole("link", { name: "ver no guia →" }).getAttribute("href")).toBe("/guia?tema=regimes");
    expect(within(screen.getByTestId("estudar-estudar.familia")).getByText("Texto padrão")).toBeTruthy();
    await aba("Diagnóstico sucessório");
    const al = await screen.findByTestId("alerta-pendencia");
    expect(al.textContent).toContain("1 imóvel com pendência");
    expect(within(al).getByRole("link", { name: "guia →" }).getAttribute("href")).toBe("/guia?tema=registro");
  });

  it("desligado esconde só os textos didáticos; contas e alertas não mudam", async () => {
    ficha();
    await aba("Diagnóstico sucessório");
    const alertas = () => screen.getAllByTestId(/^alerta-/).map((x) => [x.dataset["testid"], x.dataset["nivel"], x.querySelector("p")?.textContent]);
    const indicadores = () => screen.getByLabelText("Indicadores da família").textContent;
    await screen.findByTestId("alerta-pendencia");
    const antes = [alertas(), indicadores()];
    fireEvent.click(screen.getByRole("checkbox", { name: "Modo estudo" }));
    await waitFor(() => expect(screen.queryByTestId("estudar-estudar.diagnostico")).toBeNull());
    expect(screen.queryByRole("link", { name: "guia →" })).toBeNull();
    expect([alertas(), indicadores()]).toEqual(antes);
    expect(screen.getByTestId("alerta-pendencia").dataset["nivel"]).toBe("critico");
  });
});

describe("guia de estudo", () => {
  afterEach(() => { cleanup(); escritas.length = 0; });
  const guia = (tema?: string) => render(<QueryClientProvider client={cliente()}><GuiaEstudo tema={tema} hoje="2026-12-03" /></QueryClientProvider>);

  it("destaca o tema de ?tema= existente e avisa quando não existe", async () => {
    guia("registro");
    expect((await screen.findByTestId("tema-registro")).dataset["destacado"]).toBe("true");
    expect(screen.getByTestId("tema-regimes").dataset["destacado"]).toBeUndefined();
    expect(screen.queryByText(AVISO_TEMA)).toBeNull();
    cleanup();
    guia("nao-existe");
    expect(await screen.findByText(AVISO_TEMA)).toBeTruthy();
  });

  it("mostra selos, esconde a resposta e edita o tema", async () => {
    guia();
    const t1 = within(await screen.findByTestId("tema-regimes"));
    expect(t1.getByTestId("selo-revisao").textContent).toBe("Sem data de revisão");
    expect(within(screen.getByTestId("tema-registro")).getByTestId("selo-revisao").textContent).toBe("Revisado em 01/11/2026");
    expect(t1.queryByText("Parcial")).toBeNull();
    fireEvent.click(t1.getByRole("button", { name: "Ver resposta" }));
    expect(t1.getByTestId("resposta").textContent).toBe("Parcial");
    fireEvent.click(t1.getByRole("button", { name: /Marcar como revisado hoje/ }));
    await waitFor(() => expect(escritas).toContainEqual(["update", "wealth_guia_temas", { revisado_em: "2026-12-03" }, "t1"]));
    fireEvent.click(t1.getByRole("button", { name: /Editar tema/ }));
    fireEvent.change(await screen.findByLabelText("Título"), { target: { value: "Regimes" } });
    fireEvent.change(screen.getByLabelText("Revisado em"), { target: { value: "2026-01-10" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(escritas).toContainEqual(["update", "wealth_guia_temas", expect.objectContaining({ titulo: "Regimes", revisado_em: "2026-01-10", resumo: "Resumo R", ordem: 1 }), "t1"]));
  });
});

describe("nota do CPC 25 em Processos", () => {
  afterEach(() => { cleanup(); act(() => definirModoEstudo(true)); });
  it("aparece com o Modo estudo ligado e some desligado", async () => {
    const { NotaCpc25 } = await import("@/components/processos/GavetaProcesso");
    const qc = cliente();
    qc.setQueryData(CHAVE_TEXTOS, new Map([["estudar.cpc25", { texto: "Provável provisiona", nivel: null, tema_codigo: null }]]));
    render(<QueryClientProvider client={qc}><NotaCpc25 /></QueryClientProvider>);
    expect(screen.getByTestId("estudar-cpc25").textContent).toBe("Para estudar: Provável provisiona");
    act(() => definirModoEstudo(false));
    expect(screen.queryByTestId("estudar-cpc25")).toBeNull();
  });
});
