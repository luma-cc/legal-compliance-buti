import { describe, expect, it } from "vitest";
import {
  classificarArquivos,
  detectarEtiquetas,
  detectarNumero,
  type RegistroExistente,
} from "@/lib/societario/sharepoint";
import type { ArquivoSharePoint, AtoParaVerificacao } from "@/lib/societario/sharepoint-societario";

const pasta = { driveId: "b!drive", itemId: "RAIZ" };
const arq = (id: string, nome: string, subpasta = "", webUrl: string | null = null): ArquivoSharePoint => ({
  id,
  nome,
  subpasta,
  modificadoEm: null,
  webUrl,
});
const ato = (
  numero: number,
  nome: string | null,
  uri: string | null,
  url: string | null = null,
): AtoParaVerificacao => ({
  id: `a${numero}`,
  sociedade_id: "s1",
  numero,
  titulo: `Ato ${numero}`,
  arquivo_nome: nome,
  arquivo_uri: uri,
  arquivo_url: url,
});
const rodar = (
  arquivos: ArquivoSharePoint[],
  atos: AtoParaVerificacao[] = [],
  existentes: RegistroExistente[] = [],
  subpastasAtos: string | null = null,
) => classificarArquivos({ pasta, arquivos, atos, existentes, subpastasAtos });

describe("regras do SharePoint societário", () => {
  it("constituição e contrato social sem número viram 0", () => {
    expect(detectarNumero("Contrato Social de Constituição.pdf")).toBe(0);
    expect(detectarNumero("Constituição BTA.docx")).toBe(0);
    expect(detectarNumero("Procuração.pdf")).toBeNull();
  });

  it("lê número com ª/º/° e etiquetas de sufixo", () => {
    expect(detectarNumero("36ª ACS - registrada.pdf")).toBe(36);
    expect(detectarNumero("14º Alteração Contratual_assinada.pdf")).toBe(14);
    expect(detectarNumero("5° ACS minuta limpa.docx")).toBe(5);
    expect(detectarEtiquetas("36ª ACS - registrada.pdf")).toBe("registrada");
    expect(detectarEtiquetas("5° ACS minuta limpa.docx")).toBe("minuta, limpa");
  });

  it("marca possível versão de ato já cadastrado e mantém novo", () => {
    const [r] = rodar([arq("F1", "3ª ACS minuta.docx")], [ato(3, "outro.pdf", "file:///b!drive/X")]).registros;
    expect(r).toMatchObject({ status: "novo", possivel_versao_de: 3 });
  });

  it("subpasta comum é ignorada com motivo", () => {
    const [r] = rodar([arq("F1", "Ata.pdf", "Atas")]).registros;
    expect(r).toMatchObject({ status: "ignorado", motivo: "subpasta: Atas" });
  });

  it("subpasta listada em subpastas_atos segue a regra da raiz", () => {
    const [r] = rodar([arq("F1", "Estatuto.pdf", "Estatuto social")], [], [], "Estatuto Social; Outra").registros;
    expect(r).toMatchObject({ status: "novo", motivo: null });
  });

  it("status manual é preservado, mas arquivo cadastrado prevalece", () => {
    const manual: RegistroExistente[] = [
      { item_id: "F1", status: "ignorado", motivo: "duplicado", status_manual: true },
      { item_id: "F2", status: "ignorado", motivo: "x", status_manual: true },
    ];
    const { registros } = rodar(
      [arq("F1", "9ª ACS.pdf"), arq("F2", "2ª ACS.pdf")],
      [ato(2, null, "file:///b!drive/F2")],
      manual,
    );
    expect(registros[0]).toMatchObject({ status: "ignorado", motivo: "duplicado", status_manual: true });
    expect(registros[1]).toMatchObject({ status: "cadastrado", status_manual: false });
  });

  it("arquivo que sumiu não é recriado nem apagado pelas regras", () => {
    const { registros } = rodar([arq("F2", "2ª ACS.pdf")], [], [
      { item_id: "SUMIU", status: "novo", motivo: null, status_manual: false },
    ]);
    expect(registros.map((r) => r.item_id)).toEqual(["F2"]);
  });

  it("arquivo movido de subpasta para a raiz mantém o ato e atualiza o link", () => {
    const atos = [ato(4, "4ª ACS.pdf", "file:///b!drive/F4", "https://sp/antiga/Registros/4ª ACS.pdf")];
    const { registros, atualizacoes } = rodar(
      [arq("F4", "4ª ACS registrada.pdf", "", "https://sp/raiz/4ª ACS registrada.pdf")],
      atos,
    );
    expect(registros[0]).toMatchObject({ status: "cadastrado", subpasta: null });
    expect(atualizacoes).toEqual([
      {
        atoId: "a4",
        numero: 4,
        titulo: "Ato 4",
        campos: { arquivo_nome: "4ª ACS registrada.pdf", arquivo_url: "https://sp/raiz/4ª ACS registrada.pdf" },
      },
    ]);
  });

  it("preenche arquivo_uri vazio e não atualiza link já correto", () => {
    const { atualizacoes } = rodar(
      [arq("F1", "1ª ACS.pdf", "", "https://sp/1"), arq("F2", "2ª ACS.pdf", "", "https://sp/2")],
      [ato(1, "1ª ACS.pdf", null, "https://sp/1"), ato(2, "2ª ACS.pdf", "file:///b!drive/F2", "https://sp/2")],
    );
    expect(atualizacoes).toHaveLength(1);
    expect(atualizacoes[0]?.campos.arquivo_uri).toBe("file:///b!drive/F1");
  });
});
