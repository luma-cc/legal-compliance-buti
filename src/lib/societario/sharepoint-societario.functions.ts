import { createServerFn } from "@tanstack/react-start";
import { requireAuthorizedUser } from "@/lib/auth/authorized-middleware";
import {
  compararArquivosComAtos,
  extrairPastaSharePoint,
  listarArquivosDaPasta,
  mensagemErroGraph,
  type AtoParaVerificacao,
  type GraphListResponse,
  type ResultadoVerificacaoSharePoint,
} from "./sharepoint-societario";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/microsoft_sharepoint";
const CAMPOS_ATOS = "id, sociedade_id, numero, titulo, arquivo_nome, arquivo_uri, arquivo_url";

async function obterGraph(caminho: string): Promise<GraphListResponse> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const connectionKey = process.env["MICROSOFT_SHAREPOINT_API_KEY"];
  if (!lovableKey || !connectionKey)
    throw new Error("A conexão com o SharePoint não está configurada neste projeto.");

  const resposta = await fetch(`${GATEWAY_URL}${caminho}`, {
    method: "GET",
    redirect: "manual",
    headers: { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": connectionKey },
  });
  const corpo = await resposta.text();
  if (!resposta.ok) {
    console.error(`Microsoft Graph [${resposta.status}]: ${corpo}`);
    throw new Error(mensagemErroGraph(resposta.status, corpo));
  }
  try {
    return JSON.parse(corpo) as GraphListResponse;
  } catch {
    throw new Error(`O Microsoft Graph retornou uma resposta inválida: ${corpo}`);
  }
}

export const verificarSharePointSocietario = createServerFn({ method: "POST" })
  .middleware([requireAuthorizedUser])
  .handler(async ({ context }): Promise<ResultadoVerificacaoSharePoint> => {
    const sociedadesResposta = await context.supabase
      .from("sociedades")
      .select("id, sigla, nome, pasta_uri")
      .eq("externa", false)
      .not("pasta_uri", "is", null)
      .order("ordem")
      .order("sigla")
      .limit(1000);
    if (sociedadesResposta.error)
      throw new Error(`Não foi possível ler as sociedades: ${sociedadesResposta.error.message}`);

    const sociedades = (sociedadesResposta.data ?? []).filter((sociedade) =>
      Boolean(sociedade.pasta_uri?.trim()),
    );
    if (sociedades.length === 0) return { verificadoEm: new Date().toISOString(), sociedades: [] };

    const atos: AtoParaVerificacao[] = [];
    const ids = sociedades.map((sociedade) => sociedade.id);
    for (let inicio = 0; ; inicio += 1000) {
      const resposta = await context.supabase
        .from("atos_societarios")
        .select(CAMPOS_ATOS)
        .in("sociedade_id", ids)
        .order("sociedade_id")
        .order("numero", { ascending: false })
        .range(inicio, inicio + 999);
      if (resposta.error)
        throw new Error(`Não foi possível ler os atos societários: ${resposta.error.message}`);
      const pagina = resposta.data ?? [];
      atos.push(...pagina);
      if (pagina.length < 1000) break;
    }

    const resultados = [];
    for (const sociedade of sociedades) {
      try {
        const pasta = extrairPastaSharePoint(sociedade.pasta_uri!);
        const arquivos = await listarArquivosDaPasta(pasta, obterGraph);
        resultados.push(compararArquivosComAtos(sociedade, arquivos, atos));
      } catch (error) {
        const detalhe = error instanceof Error ? error.message : String(error);
        throw new Error(`Falha ao verificar ${sociedade.sigla}. ${detalhe}`);
      }
    }

    return { verificadoEm: new Date().toISOString(), sociedades: resultados };
  });
