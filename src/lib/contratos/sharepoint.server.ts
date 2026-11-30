import { z } from "zod";
import { caminhoGraphNextLink, extrairPastaSharePoint, normalizarNomeArquivo } from "@/lib/societario/sharepoint-societario";
import { ignorarPasta, MAX_BYTES, nomeContraparte, PASTAS_MONITORADAS, type ArquivoRede } from "./fase2";

const BASE = "https://connector-gateway.lovable.dev/microsoft_sharepoint";
const itemSchema = z.object({ id: z.string(), name: z.string(), webUrl: z.string().optional(), size: z.number().optional(), lastModifiedDateTime: z.string().optional(), folder: z.unknown().optional(), file: z.unknown().optional() });
type Item = z.infer<typeof itemSchema>;
const listaSchema = z.object({ value: z.array(itemSchema), "@odata.nextLink": z.string().optional() });

/** Graph stays GET-only; never log names, provider bodies, or personal data. */
export async function graph(caminho: string): Promise<Response> {
  if (!caminho.startsWith("/") || caminho.startsWith("//")) throw new Error("Caminho de rede inválido.");
  const chave = process.env["LOVABLE_API_KEY"], conexao = process.env["MICROSOFT_SHAREPOINT_API_KEY"];
  if (!chave || !conexao) throw new Error("A conexão com o SharePoint não está disponível.");
  const r = await fetch(`${BASE}${caminho}`, { method: "GET", headers: { Authorization: `Bearer ${chave}`, "X-Connection-Api-Key": conexao } });
  if (!r.ok) { await r.body?.cancel(); throw new Error(`Não foi possível consultar o SharePoint (HTTP ${r.status}).`); }
  return r;
}
export async function listarGraph(caminho: string): Promise<Item[]> {
  const itens: Item[] = [], visitados = new Set<string>();
  let proximo: string | undefined = caminho;
  while (proximo) {
    if (visitados.has(proximo) || visitados.size >= 100) throw new Error("A consulta da rede ultrapassou o limite de páginas.");
    visitados.add(proximo);
    const r = listaSchema.parse(await (await graph(proximo)).json());
    itens.push(...r.value); proximo = caminhoGraphNextLink(r["@odata.nextLink"]);
  }
  return itens;
}
export async function arquivosDaPasta(uri: string): Promise<ArquivoRede[]> {
  const { driveId, itemId } = extrairPastaSharePoint(uri);
  const arquivos: ArquivoRede[] = [], vistos = new Set<string>();
  async function visitar(id: string, nivel: number, subpastas: string[]) {
    if (vistos.has(id)) return;
    if (vistos.size >= 200) throw new Error("A pasta excede o limite de subpastas por verificação.");
    vistos.add(id);
    const itens = await listarGraph(`/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(id)}/children`);
    for (const item of itens) {
      if (item.file) arquivos.push({ itemId: item.id, nome: item.name, web: item.webUrl ?? null, uri: `file:///${driveId}/${item.id}`, modificadoEm: item.lastModifiedDateTime ?? null, subpastas });
      else if (item.folder && nivel < 3 && !ignorarPasta(item.name)) await visitar(item.id, nivel + 1, [...subpastas, item.name]);
    }
  }
  await visitar(itemId, 0, []); return arquivos;
}
export interface ContraparteNova { nome: string; categoria: string; tipo: string; subcategoria: string | null; empresa: string | null; uri: string; web: string | null; caminho: string }
export async function buscarPastasNovas(categoria: string | undefined, existentes: { pasta_uri: string | null; categoria: string; contraparte: string }[]) {
  const drives = await listarGraph("/sites/root/drives");
  const novas: ContraparteNova[] = [], falhas: string[] = [];
  const vistas = new Set<string>();
  for (const raiz of PASTAS_MONITORADAS.filter((p) => !categoria || p.categoria === categoria)) {
    const [biblioteca, ...segmentos] = raiz.caminho.split("/");
    const drive = drives.find((d) => normalizarNomeArquivo(d.name) === normalizarNomeArquivo(biblioteca ?? ""));
    if (!drive) { falhas.push(`${raiz.caminho}: biblioteca não encontrada.`); continue; }
    try {
      const itens = await listarGraph(`/drives/${encodeURIComponent(drive.id)}/root:/${segmentos.map(encodeURIComponent).join("/")}:/children`);
      for (const item of itens) {
        if (!item.folder || ignorarPasta(item.name) || (raiz.subcategoria === null && raiz.categoria === "fornecedor" && normalizarNomeArquivo(item.name) === "sistemas")) continue;
        const uri = `file:///${drive.id}/${item.id}`;
        const nome = nomeContraparte(item.name, raiz.categoria);
        if (vistas.has(uri) || existentes.some((e) => e.pasta_uri === uri || (e.categoria === raiz.categoria && !e.pasta_uri && normalizarNomeArquivo(e.contraparte) === normalizarNomeArquivo(nome)))) continue;
        vistas.add(uri);
        if (raiz.categoria === "gente") {
          const arqs = await arquivosDaPasta(uri);
          if (!arqs.some((a) => /\bmou\b/i.test(a.nome))) continue;
        }
        novas.push({ nome, categoria: raiz.categoria, tipo: raiz.tipo, subcategoria: raiz.subcategoria, empresa: raiz.empresa, uri, web: item.webUrl ?? null, caminho: raiz.caminho });
      }
    } catch { falhas.push(`${raiz.caminho}: não foi possível consultar esta pasta.`); }
  }
  return { novas, falhas };
}
export async function baixarPdf(uri: string) {
  const { driveId, itemId } = extrairPastaSharePoint(uri);
  const caminho = `/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(itemId)}`;
  const meta = itemSchema.parse(await (await graph(`${caminho}?$select=id,name,size,file`)).json());
  if (!/\.pdf$/i.test(meta.name) || !meta.file || (meta.size ?? 0) > MAX_BYTES) throw new Error("Selecione um PDF de até 20 MB.");
  const r = await graph(`${caminho}/content`);
  const reader = r.body?.getReader();
  if (!reader) throw new Error("Não foi possível baixar o PDF.");
  const partes: Uint8Array[] = []; let tamanho = 0;
  for (;;) { const p = await reader.read(); if (p.done) break; tamanho += p.value.byteLength; if (tamanho > MAX_BYTES) { await reader.cancel(); throw new Error("O PDF ultrapassa 20 MB."); } partes.push(p.value); }
  const bytes = new Uint8Array(tamanho); let pos = 0;
  for (const p of partes) { bytes.set(p, pos); pos += p.byteLength; }
  if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") throw new Error("O arquivo não é um PDF válido.");
  return { bytes, nome: meta.name };
}