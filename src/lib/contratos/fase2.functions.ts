import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireAuthorizedUser } from "@/lib/auth/authorized-middleware";
import { categoriaSchema, campoRevisaoSchema, classificarArquivo, compararArquivosRede, previaReclassificacao, documentosElegiveis, exigirIA, IA_DESATIVADA, MAX_LOTE, MODELO_CONTRATOS, previaLote, resultadoSchema } from "./fase2";

type DB = SupabaseClient<Database>;
const ERRO = "Não foi possível concluir a operação de contratos. Tente novamente.";
function conferir(r: { error: unknown }) { if (r.error) throw new Error(ERRO); }
const categoriaOpcional = z.object({ categoria: categoriaSchema.optional() });
async function habilitada(db: DB) {
  const r = await db.from("configuracoes_app").select("valor").eq("chave", "ia_contratos_habilitada").maybeSingle();
  conferir(r); exigirIA(r.data?.valor);
}
async function carregarContratos(db: DB, categoria?: string) {
  const todos = [];
  for (let inicio = 0; inicio < 20000; inicio += 500) {
    let q = db.from("contratos").select("*").order("id").range(inicio, inicio + 499);
    if (categoria) q = q.eq("categoria", categoria);
    const r = await q; conferir(r); todos.push(...(r.data ?? [])); if ((r.data?.length ?? 0) < 500) return todos;
  }
  throw new Error("Há contratos demais para uma única verificação.");
}
async function carregarArquivos(db: DB, ids: string[]) {
  const todos = [];
  for (let i = 0; i < ids.length; i += 100) {
    for (let inicio = 0; inicio < 10000; inicio += 500) {
      const r = await db.from("contratos_arquivos").select("*").in("contrato_id", ids.slice(i, i + 100)).order("id").range(inicio, inicio + 499);
      conferir(r); todos.push(...(r.data ?? [])); if ((r.data?.length ?? 0) < 500) break;
      if (inicio === 9500) throw new Error("Há documentos demais para uma única verificação.");
    }
  }
  return todos;
}
export const alterarControleIA = createServerFn({ method: "POST" }).middleware([requireAuthorizedUser])
  .inputValidator((d) => z.object({ habilitar: z.boolean(), confirmado: z.literal(true) }).parse(d))
  .handler(async ({ context, data }) => {
    const r = await context.supabase.from("configuracoes_app").update({ valor: String(data.habilitar) }).eq("chave", "ia_contratos_habilitada").select("chave").single();
    conferir(r); return { habilitada: data.habilitar };
  });
export const verificarPastasContratos = createServerFn({ method: "POST" }).middleware([requireAuthorizedUser])
  .inputValidator((d) => categoriaOpcional.parse(d))
  .handler(async ({ context, data }) => {
    const db = context.supabase;
    const contratos = await carregarContratos(db, data.categoria);
    const arquivos = await carregarArquivos(db, contratos.map((c) => c.id));
    const { arquivosDaPasta } = await import("./sharepoint.server");
    const resultados = [];
    for (const c of contratos.filter((c) => c.pasta_uri)) {
      if (!c.pasta_uri) continue;
      try {
        const atuais = await arquivosDaPasta(c.pasta_uri);
        const comp = compararArquivosRede(atuais, arquivos.filter((a) => a.contrato_id === c.id));
        conferir(await db.rpc("sincronizar_arquivos_contrato", { p_contrato: c.id, p_arquivos: comp.presentes.map((p) => ({ id: p.existente?.id ?? null, nome: p.arquivo.nome, tipo: classificarArquivo(p.arquivo.nome, p.arquivo.subpastas), uri: p.arquivo.uri, web: p.arquivo.web, modificado_em: p.arquivo.modificadoEm })), p_sumidos: comp.sumidos.map((a) => a.id) }));
        resultados.push({ contratoId: c.id, codigo: c.codigo, contadores: comp.contadores, erro: false });
      } catch { resultados.push({ contratoId: c.id, codigo: c.codigo, contadores: null, erro: true }); }
    }
    return { resultados, semPasta: contratos.filter((c) => !c.pasta_uri).length };
  });
export const buscarContrapartesNovas = createServerFn({ method: "POST" }).middleware([requireAuthorizedUser])
  .inputValidator((d) => categoriaOpcional.parse(d))
  .handler(async ({ context, data }) => {
    try {
      const existentes = await carregarContratos(context.supabase);
      const { buscarPastasNovas } = await import("./sharepoint.server");
      return await buscarPastasNovas(data.categoria, existentes);
    } catch { throw new Error(ERRO); }
  });
export const cadastrarContrapartesNovas = createServerFn({ method: "POST" }).middleware([requireAuthorizedUser])
  .inputValidator((d) => z.object({ categoria: categoriaSchema.optional(), uris: z.array(z.string().max(500)).min(1).max(100), confirmado: z.literal(true) }).parse(d))
  .handler(async ({ context, data }) => {
    const existentes = await carregarContratos(context.supabase);
    const { buscarPastasNovas } = await import("./sharepoint.server");
    const previa = await buscarPastasNovas(data.categoria, existentes);
    const selecionadas = previa.novas.filter((p) => data.uris.includes(p.uri));
    if (selecionadas.length !== new Set(data.uris).size) throw new Error("A lista da rede mudou. Busque novamente antes de confirmar.");
    let criadas = 0;
    for (const p of selecionadas) {
      const r = await context.supabase.rpc("cadastrar_contraparte_rede", { p_nome: p.nome, p_categoria: p.categoria, p_tipo: p.tipo, p_subcategoria: p.subcategoria ?? "", p_uri: p.uri, p_web: p.web ?? "", p_empresa: p.empresa ?? "" });
      conferir(r); criadas++;
    }
    return { criadas };
  });
export const previaLeituraLote = createServerFn({ method: "POST" }).middleware([requireAuthorizedUser])
  .inputValidator((d) => z.object({ categoria: categoriaSchema, incluirPessoais: z.boolean().default(false) }).parse(d))
  .handler(async ({ context, data }) => {
    await habilitada(context.supabase);
    const cs = await carregarContratos(context.supabase, data.categoria);
    const as = await carregarArquivos(context.supabase, cs.map((c) => c.id));
    const previa = previaLote(cs, as, data.incluirPessoais);
    return { contratos: previa.contratos.map((c) => ({ id: c.id, codigo: c.codigo })), documentos: previa.documentos };
  });
const prepararSchema = z.discriminatedUnion("modo", [
  z.object({ modo: z.literal("individual"), contratoId: z.string().uuid(), principalId: z.string().uuid(), arquivoIds: z.array(z.string().uuid()).min(1).max(100), confirmado: z.literal(true) }),
  z.object({ modo: z.literal("lote"), categoria: categoriaSchema, contratoIds: z.array(z.string().uuid()).min(1).max(MAX_LOTE), incluirPessoais: z.boolean(), pessoaisConfirmados: z.boolean(), confirmado: z.literal(true) }),
]);
export const prepararLeiturasContratos = createServerFn({ method: "POST" }).middleware([requireAuthorizedUser])
  .inputValidator((d) => prepararSchema.parse(d))
  .handler(async ({ context, data }) => {
    await habilitada(context.supabase);
    const cs = await carregarContratos(context.supabase, data.modo === "lote" ? data.categoria : undefined);
    const ids = data.modo === "lote" ? data.contratoIds : [data.contratoId];
    const as = await carregarArquivos(context.supabase, ids);
    const escolhidos = cs.filter((c) => ids.includes(c.id));
    if (escolhidos.length !== ids.length) throw new Error(ERRO);
    if (data.modo === "lote") {
      if (escolhidos.some((c) => c.dado_pessoal) && (!data.incluirPessoais || !data.pessoaisConfirmados)) throw new Error("Confirme a inclusão de contratos com dado pessoal.");
      const previa = previaLote(cs, await carregarArquivos(context.supabase, cs.map((c) => c.id)), data.incluirPessoais);
      if (previa.contratos.map((c) => c.id).join() !== ids.join()) throw new Error("A prévia mudou. Confira o lote novamente.");
    }
    const loteId = crypto.randomUUID();
    const registros = escolhidos.map((c) => {
      const elegiveis = documentosElegiveis(as.filter((a) => a.contrato_id === c.id));
      const selecionados = data.modo === "individual" ? elegiveis.filter((a) => data.arquivoIds.includes(a.id)) : elegiveis;
      if (!selecionados.length || (data.modo === "individual" && (selecionados.length !== new Set(data.arquivoIds).size || !selecionados.some((a) => a.id === data.principalId)))) throw new Error("Selecione o contrato principal e os PDFs para leitura.");
      const principalId = data.modo === "individual" ? data.principalId : selecionados.find((a) => a.tipo === "contrato")?.id ?? selecionados[0]?.id;
      return { contrato_id: c.id, modelo: MODELO_CONTRATOS, lote_id: loteId, criado_por: context.userId, contrato_atualizado_em: c.atualizado_em, arquivos_lidos: selecionados.map((a) => ({ id: a.id, uri: a.uri, principal: a.id === principalId })) };
    });
    const r = await context.supabase.from("leituras_ia_contratos").insert(registros).select("id,contrato_id");
    conferir(r); return r.data ?? [];
  });
export const executarLeituraContrato = createServerFn({ method: "POST" }).middleware([requireAuthorizedUser])
  .inputValidator((d) => z.object({ leituraId: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    await habilitada(context.supabase);
    const db = context.supabase;
    const reserva = await db.from("leituras_ia_contratos").update({ processamento: "lendo" }).eq("id", data.leituraId).eq("criado_por", context.userId).eq("processamento", "reservado").select("*").maybeSingle();
    conferir(reserva);
    if (!reserva.data) throw new Error("Esta leitura já foi iniciada ou não está disponível. Não será repetida automaticamente.");
    try {
      await habilitada(db);
      const arquivos = z.array(z.object({ id: z.string().uuid(), uri: z.string(), principal: z.boolean() })).min(1).parse(reserva.data.arquivos_lidos);
      const atuais = await carregarArquivos(db, [reserva.data.contrato_id]);
      if (arquivos.some((a) => !atuais.some((at) => at.id === a.id && at.uri === a.uri && at.status_rede !== "removido"))) throw new Error(ERRO);
      const { inferirContrato } = await import("./leitura.server");
      const { resultado, lidos } = await inferirContrato(arquivos, () => habilitada(db));
      const r = await db.from("leituras_ia_contratos").update({ resultado, arquivos_lidos: lidos, processamento: "concluido" }).eq("id", data.leituraId);
      conferir(r); return { leituraId: data.leituraId };
    } catch (e) {
      await db.from("leituras_ia_contratos").update({ processamento: "falhou" }).eq("id", data.leituraId);
      if (e instanceof Error && e.message === IA_DESATIVADA) throw e;
      throw new Error("Não foi possível concluir a leitura. O lote foi interrompido e não será repetido automaticamente.");
    }
  });
export const cancelarReservasContratos = createServerFn({ method: "POST" }).middleware([requireAuthorizedUser])
  .inputValidator((d) => z.object({ ids: z.array(z.string().uuid()).max(MAX_LOTE) }).parse(d))
  .handler(async ({ context, data }) => {
    conferir(await context.supabase.from("leituras_ia_contratos").update({ processamento: "falhou", status: "rejeitada", decidido_em: new Date().toISOString(), decidido_por: context.userId }).in("id", data.ids).eq("processamento", "reservado").eq("criado_por", context.userId));
    return { canceladas: true };
  });
export const decidirLeituraContrato = createServerFn({ method: "POST" }).middleware([requireAuthorizedUser])
  .inputValidator((d) => z.object({ leituraId: z.string().uuid(), aprovar: z.boolean(), campos: z.array(campoRevisaoSchema).max(17), confirmado: z.literal(true) }).parse(d))
  .handler(async ({ context, data }) => {
    const r = await context.supabase.from("leituras_ia_contratos").select("resultado").eq("id", data.leituraId).single(); conferir(r);
    if (data.aprovar) { try { resultadoSchema.parse(r.data?.resultado); } catch { throw new Error("Resultado indisponível para revisão."); } }
    const decisao = await context.supabase.rpc("decidir_leitura_ia_contrato", { p_leitura_id: data.leituraId, p_aprovar: data.aprovar, p_campos: data.campos });
    if (decisao.error) throw new Error("Não foi possível aplicar a revisão. Atualize os dados e confira se o contrato mudou após a leitura.");
    return { decidido: true };
  });
async function calcularReclassificacao(db: DB, categoria?: string) {
  const contratos = await carregarContratos(db, categoria);
  const arquivos = await carregarArquivos(db, contratos.map((c) => c.id));
  const { arquivosDaPasta } = await import("./sharepoint.server");
  const subpastasPorUri = new Map<string, string[]>();
  let pastasFalharam = 0;
  for (const c of contratos) {
    if (!c.pasta_uri) continue;
    try { for (const a of await arquivosDaPasta(c.pasta_uri)) subpastasPorUri.set(a.uri, a.subpastas ?? []); } catch { pastasFalharam++; }
  }
  return { ...previaReclassificacao(arquivos, new Map(contratos.map((c) => [c.id, c.categoria])), subpastasPorUri), pastasFalharam };
}
export const previaReclassificarArquivos = createServerFn({ method: "POST" }).middleware([requireAuthorizedUser])
  .inputValidator((d) => categoriaOpcional.parse(d))
  .handler(async ({ context, data }) => {
    const r = await calcularReclassificacao(context.supabase, data.categoria);
    return { total: r.total, viramOutro: r.viramOutro, porCategoria: r.porCategoria, pastasFalharam: r.pastasFalharam };
  });
export const aplicarReclassificacaoArquivos = createServerFn({ method: "POST" }).middleware([requireAuthorizedUser])
  .inputValidator((d) => categoriaOpcional.extend({ confirmado: z.literal(true) }).parse(d))
  .handler(async ({ context, data }) => {
    const r = await calcularReclassificacao(context.supabase, data.categoria);
    let alterados = 0;
    for (let i = 0; i < r.mudancas.length; i += 200) {
      const res = await context.supabase.rpc("reclassificar_arquivos_contratos", { p_mudancas: r.mudancas.slice(i, i + 200).map((m) => ({ id: m.id, tipo: m.para })) });
      conferir(res); alterados += res.data ?? 0;
    }
    return { alterados };
  });
export const desfazerReclassificacaoArquivos = createServerFn({ method: "POST" }).middleware([requireAuthorizedUser])
  .inputValidator((d) => z.object({ confirmado: z.literal(true) }).parse(d))
  .handler(async ({ context }) => {
    const res = await context.supabase.rpc("desfazer_reclassificacao_contratos"); conferir(res);
    return { restaurados: res.data ?? 0 };
  });
