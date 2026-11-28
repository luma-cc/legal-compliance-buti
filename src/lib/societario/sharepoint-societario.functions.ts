import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAuthorizedUser } from "@/lib/auth/authorized-middleware";
import type { Tables } from "@/integrations/supabase/types";
import {
  caminhoGraphNextLink,
  extrairPastaSharePoint,
  listarArquivosDaPasta,
  mensagemErroGraph,
  compararArquivosComAtos,
  type AtoSemArquivo,
  type AtoParaVerificacao,
  type GraphListResponse,
} from "./sharepoint-societario";
import { arquivoNaoEncontrado, classificarArquivos, contarArquivos, type RegistroExistente } from "./sharepoint";
import { executarLeitura, itensRemovidos, MODELO_LEITURA, ESQUEMA_RESULTADO, type ResultadoLeitura } from "./leitura-ia";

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
  sociedadeSugerida: string | null;
  atoId: string | null;
  papel: string | null;
}

export interface SociedadePainel {
  sociedadeId: string;
  sigla: string;
  nome: string;
  contadores: { novos: number; ignorados: number; cadastrados: number; complementares: number; removidos: number };
  arquivos: ArquivoPainel[];
  linksAtualizados: { numero: number; titulo: string; nome: string }[];
  atosSemArquivo: AtoSemArquivo[];
  atos: { id: string; numero: number; titulo: string }[];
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
      .select("id, sigla, nome, nome_fantasia, pasta_uri, subpastas_atos")
      .eq("externa", false)
      .order("ordem")
      .order("sigla")
      .limit(1000);
    if (sociedadesResposta.error)
      throw new Error(`Não foi possível ler as sociedades: ${sociedadesResposta.error.message}`);
    const identificacoes = sociedadesResposta.data ?? [];
    const sociedades = identificacoes.filter((s) => Boolean(s.pasta_uri?.trim()));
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
        if (!sociedade.pasta_uri) continue;
        const pasta = extrairPastaSharePoint(sociedade.pasta_uri);
        const arquivos = await listarArquivosDaPasta(pasta, obterGraph);
        const existentes: RegistroExistente[] = [];
        for (let inicio = 0; ; inicio += 1000) {
          const r = await db.from("sharepoint_arquivos")
            .select("item_id, status, motivo, status_manual, ato_id, papel")
            .eq("sociedade_id", sociedade.id).order("id").range(inicio, inicio + 999);
          if (r.error) throw new Error(`Não foi possível ler os arquivos: ${r.error.message}`);
          existentes.push(...(r.data ?? []));
          if ((r.data ?? []).length < 1000) break;
        }
        const atosSociedade = atos.filter((a) => a.sociedade_id === sociedade.id);
        const { registros, atualizacoes } = classificarArquivos({
          pasta,
          arquivos,
          atos: atosSociedade,
          subpastasAtos: sociedade.subpastas_atos,
          existentes,
          sociedadeId: sociedade.id,
          sociedades: identificacoes,
        });

        for (const at of atualizacoes) {
          const u = await db.from("atos_societarios").update(at.campos).eq("id", at.atoId).select("id").single();
          if (u.error) throw new Error(`Não foi possível atualizar o link do ato: ${u.error.message}`);
        }
        for (let inicio = 0; inicio < registros.length; inicio += 500) {
          const lote = registros.slice(inicio, inicio + 500);
          const up = await db
            .from("sharepoint_arquivos")
            .upsert(
              lote.map((r) => ({ ...r, sociedade_id: sociedade.id, visto_em: verificadoEm })),
              { onConflict: "sociedade_id,item_id" },
            ).select("item_id");
          if (up.error) throw new Error(`Não foi possível gravar os arquivos: ${up.error.message}`);
          if (up.data?.length !== lote.length)
            throw new Error("Não foi possível confirmar a gravação de todos os arquivos.");
        }

        const removidos = itensRemovidos(existentes, new Set(arquivos.map((a) => a.id)));
        for (let inicio = 0; inicio < removidos.length; inicio += 200) {
          const lote = removidos.slice(inicio, inicio + 200);
          const rm = await db.from("sharepoint_arquivos").update({ status: "removido", status_manual: false })
            .eq("sociedade_id", sociedade.id).in("item_id", lote).select("id");
          if (rm.error) throw new Error(`Não foi possível marcar arquivos removidos: ${rm.error.message}`);
        }

        const todos: Tables<"sharepoint_arquivos">[] = [];
        for (let inicio = 0; ; inicio += 1000) {
          const r = await db.from("sharepoint_arquivos").select("*")
            .eq("sociedade_id", sociedade.id).order("id").range(inicio, inicio + 999);
          if (r.error) throw new Error(`Não foi possível reler os arquivos gravados: ${r.error.message}`);
          todos.push(...(r.data ?? []));
          if ((r.data ?? []).length < 1000) break;
        }
        const vistos = new Set(arquivos.map((a) => a.id));
        if (registros.some((r) => !todos.some((t) => t.item_id === r.item_id && !arquivoNaoEncontrado(t.visto_em, verificadoEm))))
          throw new Error("A gravação dos arquivos não foi confirmada na leitura. Verifique as permissões de acesso.");
        const lista: ArquivoPainel[] = todos.map((r) => ({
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
          naoEncontrado: !vistos.has(r.item_id) && arquivoNaoEncontrado(r.visto_em, verificadoEm),
          sociedadeSugerida: r.sociedade_sugerida,
          atoId: r.ato_id,
          papel: r.papel,
        })).sort((a, b) => (a.subpasta ?? "").localeCompare(b.subpasta ?? "", "pt-BR") || a.nome.localeCompare(b.nome, "pt-BR"));
        total += atualizacoes.length;
        resultados.push({
          sociedadeId: sociedade.id,
          sigla: sociedade.sigla,
          nome: sociedade.nome,
          contadores: contarArquivos(lista),
          arquivos: lista,
          atos: atosSociedade.map(({ id, numero, titulo }) => ({ id, numero, titulo })),
          atosSemArquivo: compararArquivosComAtos(sociedade, arquivos, atosSociedade).atosSemArquivo,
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
    const primeiraUri = sociedades[0]?.pasta_uri;
    if (!primeiraUri) return { verificadoEm, sociedades: resultados, pastasNovas, totalLinksAtualizados: total };
    const primeira = extrairPastaSharePoint(primeiraUri);
    const item = await obterGraph<{ parentReference?: { id?: string } }>(
      `/drives/${encodeURIComponent(primeira.driveId)}/items/${encodeURIComponent(primeira.itemId)}?$select=id,parentReference`,
    );
    const paiId = item.parentReference?.id;
    if (paiId) {
      const todas = await db.from("sociedades").select("pasta_uri").not("pasta_uri", "is", null);
      if (todas.error) throw new Error(`Não foi possível ler as pastas conhecidas: ${todas.error.message}`);
      const conhecidas = new Set(
        (todas.data ?? []).map((s) => s.pasta_uri?.trim().replace(/\/+$/, "").split("/").pop()),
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
    if (atual.data.status === "cadastrado" || atual.data.status === "complementar")
      throw new Error("Arquivo cadastrado em um ato não pode mudar de situação.");
    const campos =
      data.acao === "ignorar"
        ? { status: "ignorado", motivo: data.motivo || "ignorado manualmente", status_manual: true }
        : { status: "novo", motivo: null, status_manual: true };
    const r = await context.supabase.from("sharepoint_arquivos").update(campos).eq("id", data.id).select("id").single();
    if (r.error) throw new Error(`Não foi possível salvar: ${r.error.message}`);
    return campos;
  });

export const vincularArquivoAto = createServerFn({ method: "POST" })
  .middleware([requireAuthorizedUser])
  .inputValidator((d) => z.object({ atoId: z.string().uuid(), arquivoId: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const r = await context.supabase.rpc("vincular_arquivo_societario", {
      p_ato_id: data.atoId,
      p_arquivo_id: data.arquivoId,
    });
    if (r.error) throw new Error(`Não foi possível vincular o arquivo: ${r.error.message}`);
    return { atoId: data.atoId, arquivoId: data.arquivoId };
  });

export const alterarVersaoAssinada = createServerFn({ method: "POST" })
  .middleware([requireAuthorizedUser])
  .inputValidator((d) => z.object({ arquivoId: z.string().uuid(), atoId: z.string().uuid().nullable() }).parse(d))
  .handler(async ({ context, data }) => {
    const r = await context.supabase.rpc("alterar_versao_assinada", { p_arquivo_id: data.arquivoId, ...(data.atoId === null ? {} : { p_ato_id: data.atoId }) });
    if (r.error) throw new Error(`Não foi possível alterar a versão assinada: ${r.error.message}`);
    return { arquivoId: data.arquivoId, atoId: data.atoId };
  });

export interface LeituraIA {
  id: string;
  arquivoId: string;
  modelo: string;
  resultado: ResultadoLeitura;
  status: string;
  createdAt: string;
  revisadoEm: string | null;
}

/** Baixa o PDF pelo Graph (GET) no servidor, envia ao modelo e grava a leitura como pendente de revisão. */
export const lerArquivoSocietario = createServerFn({ method: "POST" })
  .middleware([requireAuthorizedUser])
  .inputValidator((d) => z.object({ arquivoId: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }): Promise<LeituraIA> => {
    const db = context.supabase;
    const arq = await db.from("sharepoint_arquivos").select("id, item_id, nome, status, sociedade_id").eq("id", data.arquivoId).single();
    if (arq.error) throw new Error("Arquivo não encontrado.");
    if (arq.data.status !== "novo") throw new Error("Só arquivos novos podem ser lidos.");
    const soc = await db.from("sociedades").select("sigla, pasta_uri").eq("id", arq.data.sociedade_id).single();
    if (soc.error || !soc.data.pasta_uri) throw new Error("A sociedade não tem pasta do SharePoint.");
    const pasta = extrairPastaSharePoint(soc.data.pasta_uri);
    const atosR = await db.from("atos_societarios").select("numero, titulo, data_registro, resumo")
      .eq("sociedade_id", arq.data.sociedade_id).order("numero").limit(1000);
    if (atosR.error) throw new Error(`Não foi possível ler os atos: ${atosR.error.message}`);
    const caminhoItem = `/drives/${encodeURIComponent(pasta.driveId)}/items/${encodeURIComponent(arq.data.item_id)}`;
    const meta = await obterGraph<{ name?: string; size?: number }>(`${caminhoItem}?$select=id,name,size`);

    const resultado = await executarLeitura({
      nome: meta.name ?? arq.data.nome ?? "",
      tamanho: typeof meta.size === "number" ? meta.size : null,
      sigla: soc.data.sigla,
      atos: atosR.data ?? [],
      baixar: async () => {
        const lovableKey = process.env["LOVABLE_API_KEY"];
        const connectionKey = process.env["MICROSOFT_SHAREPOINT_API_KEY"];
        if (!lovableKey || !connectionKey) throw new Error("A conexão com o SharePoint não está configurada neste projeto.");
        const r = await fetch(`${GATEWAY_URL}${caminhoItem}/content`, {
          method: "GET",
          headers: { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": connectionKey },
        });
        if (!r.ok) {
          const corpo = await r.text();
          console.error(`Microsoft Graph [${r.status}]: ${corpo}`);
          throw new Error(mensagemErroGraph(r.status, corpo));
        }
        return new Uint8Array(await r.arrayBuffer());
      },
      chamarModelo: async (pdfBase64, instrucoes) => {
        const { generateResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
        try {
          const resposta = await generateResponse({
            model: MODELO_LEITURA,
            input: [
              { role: "system", content: [{ type: "input_text", text: instrucoes }] },
              {
                role: "user",
                content: [
                  { type: "input_file", filename: meta.name ?? "documento.pdf", file_data: `data:application/pdf;base64,${pdfBase64}` },
                  { type: "input_text", text: "Leia o documento e responda em JSON no formato pedido." },
                ],
              },
            ],
            text: { format: { type: "json_schema", name: "leitura_ato_societario", schema: ESQUEMA_RESULTADO, strict: true } },
          });
          const partes: string[] = [];
          for (const item of resposta.output ?? [])
            if (item.type === "message")
              for (const c of item.content) if (c.type === "output_text") partes.push(c.text);
          if (!partes.length) throw new Error("O modelo não devolveu resposta.");
          return partes.join("");
        } catch (error) {
          if (error instanceof GatewayError) {
            console.error("AI Gateway:", error.code, error.httpStatus, error.ids);
            if (error.httpStatus === 402) throw new Error("Os créditos de IA do workspace acabaram.");
            if (error.httpStatus === 429) throw new Error("Muitas leituras em pouco tempo. Tente de novo em instantes.");
            throw new Error("A leitura por IA falhou. Tente novamente mais tarde.");
          }
          throw error;
        }
      },
    });

    const ins = await db.from("leituras_ia").insert({
      arquivo_id: arq.data.id, modelo: MODELO_LEITURA, resultado: resultado as never, status: "pendente_revisao",
    }).select("*").single();
    if (ins.error) throw new Error(`Não foi possível gravar a leitura: ${ins.error.message}`);
    return paraLeitura(ins.data);
  });

function paraLeitura(r: Tables<"leituras_ia">): LeituraIA {
  return {
    id: r.id, arquivoId: r.arquivo_id, modelo: r.modelo, resultado: r.resultado as unknown as ResultadoLeitura,
    status: r.status, createdAt: r.created_at, revisadoEm: r.revisado_em,
  };
}

export const listarLeiturasArquivo = createServerFn({ method: "POST" })
  .middleware([requireAuthorizedUser])
  .inputValidator((d) => z.object({ arquivoId: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }): Promise<LeituraIA[]> => {
    const r = await context.supabase.from("leituras_ia").select("*").eq("arquivo_id", data.arquivoId)
      .order("created_at", { ascending: false }).limit(50);
    if (r.error) throw new Error(`Não foi possível ler o histórico: ${r.error.message}`);
    return (r.data ?? []).map(paraLeitura);
  });

const DATA = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal(""));

export const decidirLeituraIA = createServerFn({ method: "POST" })
  .middleware([requireAuthorizedUser])
  .inputValidator((d) =>
    z.discriminatedUnion("acao", [
      z.object({
        leituraId: z.string().uuid(), acao: z.literal("cadastrar"),
        dados: z.object({
          titulo: z.string().trim().min(1).max(300), data_registro: DATA, data_efeitos: DATA,
          atos: z.string().max(2000), resumo: z.string().max(600),
        }),
      }),
      z.object({ leituraId: z.string().uuid(), acao: z.literal("copia"), dados: z.object({ numero: z.number().int().min(0) }) }),
      z.object({ leituraId: z.string().uuid(), acao: z.literal("nao_e_ato"), dados: z.object({ motivo: z.string().trim().min(1).max(200) }) }),
      z.object({ leituraId: z.string().uuid(), acao: z.literal("descartar") }),
    ]).parse(d),
  )
  .handler(async ({ context, data }) => {
    const r = await context.supabase.rpc("decidir_leitura_ia", {
      p_leitura_id: data.leituraId,
      p_acao: data.acao,
      p_dados: data.acao === "descartar" ? {} : data.dados,
    });
    if (r.error) throw new Error(r.error.message);
    return { numero: r.data ?? null };
  });
