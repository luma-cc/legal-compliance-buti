import { useAbrirFicha } from "@/lib/abrir";
import { useState } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Download, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { classeSelect } from "@/components/societario/Comum";
import { formatarData } from "@/lib/societario/contratos-sociais";
import { hojeSP } from "@/lib/societario/datas-sp";
import {
  AREAS, CHAVE_PROCESSOS, POLOS, RISCOS, STATUS, TIPOS, filtrarProcessos, formatarCnj, formatarReais, gerarCsv, indexar, indicadores,
  ordenarProcessos, processosQuery, proximoPrazo, temGrave, type FiltrosProcessos,
} from "@/lib/processos/processos";
import { GavetaProcesso } from "./GavetaProcesso";

function baixar(nome: string, conteudo: string) {
  const url = URL.createObjectURL(new Blob([`\uFEFF${conteudo}`], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = nome; a.click(); URL.revokeObjectURL(url);
}
function Indicador({ rotulo, valor, legenda, alerta }: { rotulo: string; valor: string | number; legenda?: string; alerta?: boolean }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{rotulo}</p>
      <p className={`mt-1 font-display text-2xl font-semibold ${alerta ? "text-destructive" : "text-primary"}`}>{valor}</p>
      {legenda && <p className="mt-1 text-xs text-muted-foreground">{legenda}</p>}
    </div>
  );
}
const corRisco: Record<string, string> = { provavel: "text-destructive", possivel: "text-amber-700 dark:text-amber-300", remoto: "text-muted-foreground" };

export function ListaProcessos({ filtros, mudar, abrir, limparAbrir }: { filtros: FiltrosProcessos; mudar: (f: FiltrosProcessos) => void; abrir?: string | undefined; limparAbrir?: () => void }) {
  const { data } = useSuspenseQuery(processosQuery);
  const qc = useQueryClient();
  const hoje = hojeSP();
  const ix = indexar(data);
  const lista = ordenarProcessos(filtrarProcessos(data.processos, filtros, ix), ix);
  const ind = indicadores(data.processos, ix, hoje);
  const [abertoId, setAbertoId] = useState<string | null>(null);
  const [novo, setNovo] = useState(false);
  const set = (p: Partial<FiltrosProcessos>) => mudar({ ...filtros, ...p });
  const internas = data.sociedades.filter((s) => !s.externa);
  const aberto = data.processos.find((p) => p.id === abertoId) ?? null;
  const ficha = useAbrirFicha(abrir, data.processos.map((p) => p.id), setAbertoId, limparAbrir);
  const opcoes = (o: Record<string, string>) => Object.entries(o).map(([id, r]) => <option key={id} value={id}>{r}</option>);

  return (
    <main className="mx-auto max-w-7xl px-5 py-12">
      {ficha.aviso && <p role="status" className="mb-4 rounded-md border border-amber-400/60 bg-amber-50 px-3 py-2 text-sm dark:bg-amber-950/30">{ficha.aviso}</p>}
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-semibold text-primary">Processos</h1>
          <p className="mt-2 text-muted-foreground">Processos judiciais, administrativos e arbitrais das empresas do grupo.</p>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={() => baixar(`processos_${hoje}.csv`, gerarCsv(lista, ix))}><Download className="h-4 w-4" />Exportar CSV</Button>
          <Button onClick={() => { setAbertoId(null); setNovo(true); }}><Plus className="h-4 w-4" />Novo processo</Button>
        </div>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador rotulo="Em andamento" valor={ind.emAndamento} legenda={`${ind.comGrave} com alerta grave`} />
        <Indicador rotulo="Prazo vencido" valor={ind.prazoVencido} alerta={ind.prazoVencido > 0} />
        <Indicador rotulo="Andamentos novos" valor={ind.andamentosNovos} />
        <Indicador rotulo="Risco provável" valor={formatarReais(ind.riscoProvavel)} legenda="base para provisão contábil" />
      </div>

      <div className="mt-6 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Input className="sm:col-span-2" placeholder="Buscar título, número, objeto, contrária…" aria-label="Buscar" value={filtros.busca ?? ""} onChange={(e) => set({ busca: e.target.value || undefined })} />
        <select aria-label="Empresa" className={classeSelect} value={filtros.empresa ?? ""} onChange={(e) => set({ empresa: e.target.value || undefined })}>
          <option value="">Todas as empresas</option>{internas.map((s) => <option key={s.id} value={s.id}>{s.sigla}</option>)}
        </select>
        <select aria-label="Tipo" className={classeSelect} value={filtros.tipo ?? ""} onChange={(e) => set({ tipo: e.target.value || undefined })}><option value="">Todos os tipos</option>{opcoes(TIPOS)}</select>
        <select aria-label="Área" className={classeSelect} value={filtros.area ?? ""} onChange={(e) => set({ area: e.target.value || undefined })}><option value="">Todas as áreas</option>{opcoes(AREAS)}</select>
        <select aria-label="Status" className={classeSelect} value={filtros.status ?? ""} onChange={(e) => set({ status: e.target.value || undefined })}><option value="">Todos os status</option>{opcoes(STATUS)}</select>
        <select aria-label="Risco" className={classeSelect} value={filtros.risco ?? ""} onChange={(e) => set({ risco: e.target.value || undefined })}><option value="">Todos os riscos</option>{opcoes(RISCOS)}</select>
        <select aria-label="Polo" className={classeSelect} value={filtros.polo ?? ""} onChange={(e) => set({ polo: e.target.value || undefined })}><option value="">Todos os polos</option>{opcoes(POLOS)}</select>
      </div>
      <div className="mt-2 flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" checked={!!filtros.abertos} onChange={(e) => set({ abertos: e.target.checked || undefined })} />Só abertos</label>
        <span className="text-muted-foreground">{lista.length} de {data.processos.length} processo(s)</span>
      </div>

      {data.processos.length === 0 ? <p className="mt-10 text-muted-foreground">Nenhum processo cadastrado ainda.</p> : (
        <div className="mt-4 overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader><TableRow>
              <TableHead>Processo</TableHead><TableHead>Tribunal e órgão</TableHead><TableHead>Empresas</TableHead><TableHead>Escritório</TableHead>
              <TableHead>Último andamento</TableHead><TableHead>Próximo prazo</TableHead><TableHead>Risco</TableHead><TableHead>Status</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {lista.map((p) => {
                const ult = ix.andamentosPor.get(p.id)?.[0];
                const prx = proximoPrazo(ix.prazosPor.get(p.id) ?? []);
                const resumo = ult ? (ult.resumo || ult.texto || "").slice(0, 90) : "";
                return (
                  <TableRow key={p.id} className={`cursor-pointer ${p.status === "encerrado" ? "opacity-60" : ""}`} onClick={() => { setNovo(false); setAbertoId(p.id); }}>
                    <TableCell className="max-w-xs">
                      <button type="button" className="text-left font-medium text-primary hover:underline">{p.titulo}</button>
                      {temGrave(p, ix, hoje) && <span className="ml-2 rounded bg-destructive/10 px-1.5 py-0.5 text-xs font-semibold text-destructive">atenção</span>}
                      <p className="truncate text-xs text-muted-foreground">{[formatarCnj(p.numero), TIPOS[p.tipo] ?? p.tipo].filter(Boolean).join(" · ")}</p>
                    </TableCell>
                    <TableCell className="text-sm">{p.tribunal || "—"}{p.orgao && <p className="text-xs text-muted-foreground">{p.orgao}</p>}</TableCell>
                    <TableCell>{(ix.empresasPor.get(p.id) ?? []).map((id) => ix.siglaPor.get(id)).join(", ") || "—"}</TableCell>
                    <TableCell>{p.escritorio || "—"}</TableCell>
                    <TableCell className="max-w-xs text-sm">{ult ? <><span className="whitespace-nowrap">{formatarData(ult.data)}</span><p className="truncate text-xs text-muted-foreground">{resumo}</p></> : "—"}</TableCell>
                    <TableCell className={`whitespace-nowrap ${prx && prx.data < hoje ? "font-semibold text-destructive" : ""}`}>{prx ? formatarData(prx.data) : "—"}</TableCell>
                    <TableCell className={corRisco[p.risco ?? ""] ?? ""}>{p.risco ? RISCOS[p.risco] : "—"}</TableCell>
                    <TableCell>{STATUS[p.status] ?? p.status}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
      <GavetaProcesso processo={aberto} novo={novo && !aberto} dados={data} ix={ix}
        aoFechar={() => { setAbertoId(null); setNovo(false); }}
        aoMudar={() => qc.invalidateQueries({ queryKey: CHAVE_PROCESSOS })}
        aoCriar={(id) => { setNovo(false); setAbertoId(id); }} />
    </main>
  );
}
