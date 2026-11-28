import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Organograma } from "@/components/societario/Organograma";
import { organogramaQuery, type DadosOrganograma } from "@/lib/societario/organograma-query";
import { construirOrganograma } from "@/lib/societario/organograma";
import type { Ato, Alerta, Sociedade, Socio } from "@/lib/societario/contratos-sociais";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn() } }));

const TITULO_DA_PAGINA = "Organograma | Butiá Legal & Compliance";
const sociedade = { id: "s1", sigla: "BPSA", nome: "Butiá Participações S.A.", externa: false, ato_vigente: 1, ordenacao_atos: "numero" } as Sociedade;
const socio = { id: "p1", sociedade_id: "s1", sociedade_socia_id: null, nome: "Matheus", documento: "123.456.789-00", quotas: "10", percentual: 4,
  rotulo_organograma: null, mostrar_no_organograma: true, cor_organograma: "verde", ordem_organograma: null, camada_organograma: null } as Socio;
const ato = { id: "a1", sociedade_id: "s1", numero: 1, titulo: "1ª alteração", data_registro: "2026-05-10", data_efeitos: null, altera_participacao: true } as Ato;
const dados: DadosOrganograma = { grafo: construirOrganograma([sociedade], [socio]), sociedades: [sociedade], socios: [socio], atos: [ato], alertas: [] as Alerta[] };

function desenhar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  qc.setQueryData(organogramaQuery.queryKey, dados);
  render(<QueryClientProvider client={qc}><Organograma /></QueryClientProvider>);
}

function imprimirCom(mes?: string) {
  document.title = TITULO_DA_PAGINA;
  desenhar();
  let tituloNaImpressao = "";
  vi.spyOn(window, "print").mockImplementation(() => { tituloNaImpressao = document.title; });
  fireEvent.click(screen.getByRole("button", { name: "Gerar PDF" }));
  const janela = screen.getByRole("dialog");
  const campo = within(janela).getByLabelText("Mês/ano de referência");
  if (mes) fireEvent.change(campo, { target: { value: mes } });
  fireEvent.click(within(janela).getByRole("button", { name: "Gerar PDF" }));
  return { tituloNaImpressao, valorDoCampo: (campo as HTMLInputElement).value };
}

describe("nome do PDF do organograma", () => {
  afterEach(() => { cleanup(); vi.restoreAllMocks(); document.title = ""; });
  beforeEach(() => { vi.clearAllMocks(); });

  it("usa Maio 2026 como mês de referência calculado do ato que altera participações", () => {
    const { tituloNaImpressao, valorDoCampo } = imprimirCom();
    expect(valorDoCampo).toBe("2026-05");
    expect(tituloNaImpressao).toBe("butia_organograma_societario_2026-05");
    expect(document.title).toBe(TITULO_DA_PAGINA);
  });

  it("acompanha o mês trocado no diálogo e restaura o título depois da impressão", () => {
    const { tituloNaImpressao } = imprimirCom("2026-03");
    expect(tituloNaImpressao).toBe("butia_organograma_societario_2026-03");
    expect(document.title).toBe(TITULO_DA_PAGINA);
  });

  it("mantém a composição ligada na tela e desligada inicialmente no PDF, podendo incluí-la sem mudar o título", () => {
    desenhar();
    expect(screen.getByRole("switch", { name: "Mostrar composição nos cartões" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Gerar PDF" }));
    const janela = screen.getByRole("dialog");
    const opcao = within(janela).getByRole("checkbox", { name: "Incluir composição nos cartões" });
    expect(opcao.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(opcao);
    let titulo = ""; let temComposicao = false;
    vi.spyOn(window, "print").mockImplementation(() => {
      titulo = document.title;
      temComposicao = Boolean(document.querySelector(".organograma-impressao")?.textContent?.includes("Composição"));
    });
    fireEvent.click(within(janela).getByRole("button", { name: "Gerar PDF" }));
    expect(temComposicao).toBe(true);
    expect(titulo).toBe("butia_organograma_societario_2026-05");
  });
});
