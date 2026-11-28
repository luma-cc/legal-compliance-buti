import { describe, expect, it } from "vitest";
import {
  classificarArquivos,
  detectarEtiquetas,
  detectarNumero,
  arquivoNaoEncontrado,
  contarArquivos,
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
  it("Clicksign do mesmo número cadastrado é complementar assinada", () => {
    const r = rodar([arq("C3", "3ª ACS Clicksign.pdf")], [ato(3, "original.pdf", "file:///b!drive/F3")]);
    expect(r.registros[0]).toMatchObject({ status: "complementar", motivo: null, ato_id: "a3", papel: "assinada", etiquetas: "clicksign", possivel_versao_de: null });
    expect(rodar([arq("C4", "4ª ACS Clicksign.pdf")], [ato(3, null, "file:///b!drive/F3")]).registros[0]?.status).toBe("novo");
    expect(detectarEtiquetas("3ª ACS_Clicksign_final.pdf")).toBe("clicksign");
    expect(classificarArquivos({ pasta, arquivos: [arq("C3", "3ª ACS Clicksign.pdf")],
      atos: [ato(3, null, "file:///b!drive/F3")], sociedadeId: "outra", existentes: [], subpastasAtos: null }).registros[0]?.status).toBe("novo");
  });

  it("etiqueta assinada com número casado também é complementar", () => {
    expect(rodar([arq("S3", "3ª ACS assinada.pdf")], [ato(3, null, "file:///b!drive/F3")]).registros[0])
      .toMatchObject({ status: "complementar", ato_id: "a3", papel: "assinada" });
  });

  it("assinada sem número casado continua nova inclusive em subpasta", () => {
    expect(rodar([arq("S4", "4ª ACS Clicksign.pdf", "Assinadas")], [ato(3, null, "file:///b!drive/F3")]).registros[0])
      .toMatchObject({ status: "novo", ato_id: null, papel: null });
  });

  it("mantém a versão assinada existente mesmo que ausente e avisa sobre a nova", () => {
    const r = rodar([arq("N3", "3ª ACS Clicksign.pdf")], [ato(3, null, "file:///b!drive/F3")],
      [{ item_id: "S3", status: "complementar", motivo: null, status_manual: false, ato_id: "a3", papel: "assinada" }]);
    expect(r.registros[0]).toMatchObject({ status: "novo", ato_id: null, papel: null, motivo: "o ato já tem versão assinada" });
  });

  it("vincula só uma das duas versões assinadas novas do mesmo ato", () => {
    const r = rodar([arq("C3", "3ª ACS Clicksign.pdf"), arq("S3", "3ª ACS assinada.pdf")], [ato(3, null, "file:///b!drive/F3")]);
    expect(r.registros.map((a) => a.status)).toEqual(["complementar", "novo"]);
    expect(r.registros[1]?.motivo).toBe("o ato já tem versão assinada");
  });

  it("preserva complementar e atualiza seu endereço sem alterar o documento principal", () => {
    const r = rodar([arq("C3", "assinatura renomeada.pdf", "Assinadas", "https://sp/nova")], [ato(3, null, "file:///b!drive/F3")],
      [{ item_id: "C3", status: "complementar", motivo: null, status_manual: false, ato_id: "a3", papel: "assinada" }]);
    expect(r.registros[0]).toMatchObject({ status: "complementar", ato_id: "a3", web_url: "https://sp/nova" });
    expect(r.atualizacoes).toEqual([]);
  });

  it("desvinculada permanece nova na próxima verificação", () => {
    const r = rodar([arq("C3", "3ª ACS Clicksign.pdf")], [ato(3, null, "file:///b!drive/F3")],
      [{ item_id: "C3", status: "novo", motivo: null, status_manual: true, ato_id: null, papel: null }]);
    expect(r.registros[0]).toMatchObject({ status: "novo", ato_id: null, papel: null });
  });

  it("complementares não entram no contador de novos", () => {
    expect(contarArquivos([{ status: "complementar", naoEncontrado: false }, { status: "novo", naoEncontrado: false }]))
      .toMatchObject({ novos: 1, complementares: 1, cadastrados: 0, ignorados: 0 });
  });

  it("DOCX de constituição com ato 0 cadastrado é minuta ignorada", () => {
    expect(rodar([arq("M0", "CONSTITUIÇÃO.docx")], [ato(0, "original.pdf", "file:///b!drive/F0")]).registros[0])
      .toMatchObject({ status: "ignorado", motivo: "minuta da constituição", numero_detectado: 0 });
    expect(rodar([arq("M0", "Constituição.docx")]).registros[0]?.status).toBe("novo");
    expect(rodar([arq("M0", "Constituição.pdf")], [ato(0, null, "file:///b!drive/F0")]).registros[0]?.status).toBe("novo");
  });

  it("desfazer classificação automática preserva novo na verificação seguinte", () => {
    const r = rodar([arq("C3", "3ª ACS Clicksign.pdf")], [ato(3, null, "file:///b!drive/F3")],
      [{ item_id: "C3", status: "novo", motivo: null, status_manual: true }]);
    expect(r.registros[0]).toMatchObject({ status: "novo", motivo: null, status_manual: true });
  });

  it.each(["cartão cnpj", "qsa", "certidão", "comprovante", "protocolo", "capa", "recibo", "guia"])("ignora documento de apoio %s na raiz", (palavra) => {
    expect(rodar([arq("AP", `${palavra.toUpperCase()}.pdf`)]).registros[0])
      .toMatchObject({ status: "ignorado", motivo: `documento de apoio: ${palavra}` });
  });

  it.each(["(BTA)", "(CA-BTA)", "(BTA Corban)"])("prefixo %s de outra sociedade mantém novo sem possível versão", (prefixo) => {
    const r = classificarArquivos({ pasta, arquivos: [arq("X", `${prefixo} 3ª ACS Clicksign.pdf`)],
      atos: [ato(3, null, "file:///b!drive/F3")], existentes: [], subpastasAtos: null, sociedadeId: "s1",
      sociedades: [{ id: "s1", sigla: "BGI", nome: "Butiá Gestão", nome_fantasia: null },
        { id: "s2", sigla: "BTA", nome: "BTA Correspondente Bancário Ltda.", nome_fantasia: "BTA Corban" }] });
    expect(r.registros[0]).toMatchObject({ status: "novo", sociedade_sugerida: "BTA", possivel_versao_de: null });
  });

  it("arquivo visto agora com formato de data do banco não é ausente", () => {
    expect(arquivoNaoEncontrado("2026-11-28T12:44:10.069+00:00", "2026-11-28T12:44:10.069Z")).toBe(false);
    expect(arquivoNaoEncontrado("2026-11-28T12:21:01.792+00:00", "2026-11-28T12:44:10.069Z")).toBe(true);
  });

  it("contadores usam arquivos presentes após releitura da gravação", () => {
    const vistos = Array.from({ length: 39 }, () => ({ status: "cadastrado", naoEncontrado: false }));
    expect(contarArquivos([...vistos, ...Array.from({ length: 8 }, () => ({ status: "novo", naoEncontrado: false })),
      { status: "novo", naoEncontrado: true }])).toMatchObject({ novos: 8, ignorados: 0, cadastrados: 39, complementares: 0 });
  });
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
