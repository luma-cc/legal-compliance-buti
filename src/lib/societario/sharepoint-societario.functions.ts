import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAuthorizedUser } from "@/lib/auth/authorized-middleware";
import {
  caminhoGraphNextLink,
  extrairPastaSharePoint,
  listarArquivosDaPasta,
  mensagemErroGraph,
  type AtoParaVerificacao,
  type GraphListResponse,
} from "./sharepoint-societario";
import { classificarArquivos } from "./sharepoint";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/microsoft_sharepoint";
const CAMPOS_ATOS = "id, sociedade_id, numero, titulo, arquivo_nome, arquivo_uri, arquivo_url";

export interface ArquivoPainel {
  id: string;
  itemId: string;
  nome: string;
  subpasta: string | null;
  webUrl: string | null;
  modificadoEm: string | null;
  status: string;
  motivo: string | null;
  numeroDetectado: number | null;
  etiquetas: string | null;
  possivelVersaoDe: number | null;
  statusManual: boolean;
  naoEncontrado: boolean;
}

export interface SociedadePainel {
  sociedadeId: string;
  sigla: string;
  nome: string;
  contadores: { novos: number; ignorados: number; cadastrados: number };
  arquivos: ArquivoPainel[];
  linksAtualizados: { numero: number; titulo: string; nome: string }[];
}

export interface ResultadoPainelSharePoint {
  verificadoEm: string;
  sociedades: SociedadePainel[];
  pastasNovas: { nome: string; webUrl: string | null }[];
  totalLinksAtualizados: number;
}

async function obterGraph<T = GraphListResponse>(caminho: string): Promise<T> {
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
    return JSON.parse(corpo) as T;
  } catch {
    throw new Error(`O Microsoft Graph retornou uma resposta inválida: ${corpo}`);
  }
}

export const verificarSharePointSocietario = createServerFn({ method: "POST" })
  .middleware([requireAuthorizedUser])
  .handler(async ({ context }): Promise<ResultadoPainelSharePoint> => {
    const db = context.supabase;
    const verificadoEm = new Date().toISOString();
    const sociedadesResposta = await db
      .from("sociedades")
      .select("id, sigla, nome, pasta_uri, subpastas_atos")
      .eq("externa", false)
      .not("pasta_uri", "is", null)
      .order("ordem")
      .order("sigla")
      .limit(1000);
    if (sociedadesResposta.error)
      throw new Error(`Não foi possível ler as sociedades: ${sociedadesResposta.error.message}`);
    const sociedades = (sociedadesResposta.data ?? []).filter((s) => Boolean(s.pasta_uri?.trim()));
    if (sociedades.length === 0)
      return { verificadoEm, sociedades: [], pastasNovas: [], totalLinksAtualizados: 0 };
    const ids = sociedades.map((s) => s.id);

    const atos: AtoParaVerificacao[] = [];
    for (let inicio = 0; ; inicio += 1000) {
      const r = await db
        .from("atos_societarios")
        .select(CAMPOS_ATOS)
        .in("sociedade_id", ids)
        .order("id")
        .range(inicio, inicio + 999);
      if (r.error) throw new Error(`Não foi possível ler os atos societários: ${r.error.message}`);
      atos.push(...(r.data ?? []));
      if ((r.data ?? []).length < 1000) break;
    }

    const resultados: SociedadePainel[] = [];
    let total = 0;
    for (const sociedade of sociedades) {
      try {
        const pasta = extrairPastaSharePoint(sociedade.pasta_uri!);
        const arquivos = await listarArquivosDaPasta(pasta, obterGraph);
        const existentesR = await db
          .from("sharepoint_arquivos")
          .select("item_id, status, motivo, status_manual")
          .eq("sociedade_id", sociedade.id)
          .limit(5000);
        if (existentesR.error) throw new Error(existentesR.error.message);
        const { registros, atualizacoes } = classificarArquivos({
          pasta,
          arquivos,
          atos: atos.filter((a) => a.sociedade_id === sociedade.id),
          subpastasAtos: sociedade.subpastas_atos,
          existentes: existentesR.data ?? [],
        });

        for (const at of atualizacoes) {
          const u = await db.from("atos_societarios").update(at.campos).eq("id", at.atoId);
          if (u.error) throw new Error(`Não foi possível atualizar o link do ato: ${u.error.message}`);
        }
        if (registros.length > 0) {
          const up = await db
            .from("sharepoint_arquivos")
            .upsert(
              registros.map((r) => ({ ...r, sociedade_id: sociedade.id, visto_em: verificadoEm })),
              { onConflict: "sociedade_id,item_id" },
            );
          if (up.error) throw new Error(`Não foi possível gravar os arquivos: ${up.error.message}`);
        }

        const todos = await db
          .from("sharepoint_arquivos")
          .select("*")
          .eq("sociedade_id", sociedade.id)
          .order("subpasta", { nullsFirst: true })
          .order("nome")
          .limit(5000);
        if (todos.error) throw new Error(todos.error.message);
        const lista: ArquivoPainel[] = (todos.data ?? []).map((r) => ({
          id: r.id,
          itemId: r.item_id,
          nome: r.nome ?? "",
          subpasta: r.subpasta,
          webUrl: r.web_url,
          modificadoEm: r.modificado_em,
          status: r.status,
          motivo: r.motivo,
          numeroDetectado: r.numero_detectado,
          etiquetas: r.etiquetas,
          possivelVersaoDe: r.possivel_versao_de,
          statusManual: r.status_manual,
          naoEncontrado: r.visto_em !== verificadoEm,
        }));
        const presentes = lista.filter((a) => !a.naoEncontrado);
        total += atualizacoes.length;
        resultados.push({
          sociedadeId: sociedade.id,
          sigla: sociedade.sigla,
          nome: sociedade.nome,
          contadores: {
            novos: presentes.filter((a) => a.status === "novo").length,
            ignorados: presentes.filter((a) => a.status === "ignorado").length,
            cadastrados: presentes.filter((a) => a.status === "cadastrado").length,
          },
          arquivos: lista,
          linksAtualizados: atualizacoes.map((a) => ({
            numero: a.numero,
            titulo: a.titulo,
            nome: a.campos.arquivo_nome,
          })),
        });
      } catch (error) {
        const detalhe = error instanceof Error ? error.message : String(error);
        throw new Error(`Falha ao verificar ${sociedade.sigla}. ${detalhe}`);
      }
    }

    // Pastas novas: filhos da pasta pai que não correspondem a nenhum pasta_uri.
    const pastasNovas: ResultadoPainelSharePoint["pastasNovas"] = [];
    const primeira = extrairPastaSharePoint(sociedades[0]!.pasta_uri!);
    const item = await obterGraph<{ parentReference?: { id?: string } }>(
      `/drives/${encodeURIComponent(primeira.driveId)}/items/${encodeURIComponent(primeira.itemId)}?$select=id,parentReference`,
    );
    const paiId = item.parentReference?.id;
    if (paiId) {
      const todas = await db.from("sociedades").select("pasta_uri").not("pasta_uri", "is", null);
      const conhecidas = new Set(
        (todas.data ?? []).map((s) => s.pasta_uri!.trim().replace(/\/+$/, "").split("/").pop()),
      );
      let proximo: string | undefined =
        `/drives/${encodeURIComponent(primeira.driveId)}/items/${encodeURIComponent(paiId)}/children?$select=id,name,folder,webUrl`;
      while (proximo) {
        const r: GraphListResponse = await obterGraph(proximo);
        for (const f of r.value ?? [])
          if (f.folder && f.id && f.name && !conhecidas.has(f.id))
            pastasNovas.push({ nome: f.name, webUrl: f.webUrl ?? null });
        proximo = caminhoGraphNextLink(r["@odata.nextLink"]);
      }
    }

    return { verificadoEm, sociedades: resultados, pastasNovas, totalLinksAtualizados: total };
  });

export const alterarStatusArquivo = createServerFn({ method: "POST" })
  .middleware([requireAuthorizedUser])
  .inputValidator((d) =>
    z
      .object({
        id: z.string().uuid(),
        acao: z.enum(["ignorar", "desfazer"]),
        motivo: z.string().trim().max(200).optional(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const atual = await context.supabase
      .from("sharepoint_arquivos")
      .select("status")
      .eq("id", data.id)
      .single();
    if (atual.error) throw new Error("Arquivo não encontrado.");
    if (atual.data.status === "cadastrado")
      throw new Error("Arquivo cadastrado em um ato não pode mudar de situação.");
    const campos =
      data.acao === "ignorar"
        ? { status: "ignorado", motivo: data.motivo || "ignorado manualmente", status_manual: true }
        : { status: "novo", motivo: null, status_manual: true };
    const r = await context.supabase.from("sharepoint_arquivos").update(campos).eq("id", data.id);
    if (r.error) throw new Error(`Não foi possível salvar: ${r.error.message}`);
    return campos;
  });
