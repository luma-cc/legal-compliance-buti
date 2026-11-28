import { describe, expect, it } from "vitest";
import {
  caminhoGraphNextLink,
  compararArquivosComAtos,
  extrairPastaSharePoint,
  listarArquivosDaPasta,
  mensagemErroGraph,
  normalizarNomeArquivo,
  type ArquivoSharePoint,
  type AtoParaVerificacao,
  type GraphListResponse,
} from "@/lib/societario/sharepoint-societario";

const arquivo = (id: string, nome: string): ArquivoSharePoint => ({
  id,
  nome,
  subpasta: "",
  modificadoEm: null,
  webUrl: null,
});
const ato = (id: string, nome: string | null, uri: string | null): AtoParaVerificacao => ({
  id,
  sociedade_id: "s1",
  numero: Number(id.replace(/\D/g, "")),
  titulo: `Ato ${id}`,
  arquivo_nome: nome,
  arquivo_uri: uri,
  arquivo_url: null,
});

describe("verificação do SharePoint societário", () => {
  it("extrai driveId e itemId e recusa outro formato", () => {
    expect(extrairPastaSharePoint("file:///b!abc123/01ITEM/")).toEqual({
      driveId: "b!abc123",
      itemId: "01ITEM",
    });
    expect(() => extrairPastaSharePoint("https://exemplo.com/pasta")).toThrow("formato");
  });

  it("compara nomes sem diferenciar maiúsculas e acentos", () => {
    expect(normalizarNomeArquivo("  Alteração Societária.PDF ")).toBe("alteracao societaria.pdf");
  });

  it("casa por URI ou nome, sem usar o nome quando a URI existe e difere", () => {
    const atos = [
      ato("a0", "Alteração.pdf", null),
      ato("a1", "nome-que-nao-deve-ser-usado.pdf", "file:///b!drive/ITEM2"),
      ato("a2", null, null),
      ato("a3", "Outra URI.pdf", "file:///b!drive/ITEM-ANTIGO"),
    ];
    const arquivos = [
      arquivo("F1", "alteracao.pdf"),
      arquivo("ITEM2", "segundo.pdf"),
      arquivo("F3", "Outra URI.pdf"),
    ];
    const resultado = compararArquivosComAtos(
      { id: "s1", sigla: "BTA", nome: "Butiá" },
      arquivos,
      atos,
    );
    expect(resultado.totais).toEqual({ arquivos: 3, atos: 4, casados: 2 });
    expect(resultado.arquivosNovos.map((item) => item.id)).toEqual(["F3"]);
    expect(resultado.atosSemArquivo.map((item) => item.id)).toEqual(["a3", "a2"]);
  });

  it("pagina e entra em apenas três níveis de subpastas, ignorando outros formatos", async () => {
    const segundaPagina =
      "https://graph.microsoft.com/v1.0/drives/d/items/i/children?$skiptoken=abc";
    const respostas: Record<string, GraphListResponse> = {
      "/drives/d/items/i/children": {
        value: [
          { id: "f1", name: "root.PDF", file: {} },
          { id: "pasta-a", name: "Contratos", folder: {} },
        ],
        "@odata.nextLink": segundaPagina,
      },
      "/drives/d/items/i/children?$skiptoken=abc": {
        value: [
          { id: "f2", name: "segundo.docx", file: {} },
          { id: "f3", name: "ignorar.txt", file: {} },
        ],
      },
      "/drives/d/items/pasta-a/children": { value: [{ id: "pasta-b", name: "2026", folder: {} }] },
      "/drives/d/items/pasta-b/children": {
        value: [{ id: "pasta-c", name: "Registrados", folder: {} }],
      },
      "/drives/d/items/pasta-c/children": {
        value: [
          { id: "f4", name: "profundo.pdf", file: {} },
          { id: "pasta-d", name: "Não entrar", folder: {} },
        ],
      },
    };
    const chamados: string[] = [];
    const arquivos = await listarArquivosDaPasta({ driveId: "d", itemId: "i" }, async (caminho) => {
      chamados.push(caminho);
      const resposta = respostas[caminho];
      if (!resposta) throw new Error(`Caminho inesperado: ${caminho}`);
      return resposta;
    });
    expect(arquivos.map((item) => item.id)).toEqual(["f1", "f2", "f4"]);
    expect(arquivos.find((item) => item.id === "f4")?.subpasta).toBe("Contratos/2026/Registrados");
    expect(chamados).not.toContain("/drives/d/items/pasta-d/children");
  });

  it("explica autorização e limite de consultas preservando o erro exato do Graph", () => {
    expect(mensagemErroGraph(401, '{"error":"expirado"}')).toContain(
      'Microsoft Graph [401]: {"error":"expirado"}',
    );
    expect(mensagemErroGraph(401, "negado")).toContain("Reconecte em Connectors.");
    expect(mensagemErroGraph(403, "negado")).toContain("Reconecte em Connectors.");
    expect(mensagemErroGraph(429, "limite")).toContain("Aguarde e tente novamente.");
  });

  it("aceita somente paginação HTTPS do próprio Microsoft Graph", () => {
    expect(
      caminhoGraphNextLink(
        "https://graph.microsoft.com/v1.0/drives/d/items/i/children?$skiptoken=x",
      ),
    ).toBe("/drives/d/items/i/children?$skiptoken=x");
    expect(() => caminhoGraphNextLink("https://exemplo.com/v1.0/drives/d")).toThrow("inválido");
  });
});
