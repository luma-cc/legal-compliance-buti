import { useState } from "react";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { classeSelect } from "@/components/societario/Comum";
import { CHAVE_COMPLIANCE, complianceQuery, type Papel } from "@/lib/compliance/compliance";
import { checar, vazio } from "./Comum";

export function Papeis() {
  const { data } = useSuspenseQuery(complianceQuery);
  const resp = useQuery({ queryKey: ["responsaveis"], queryFn: async () => { const r = await supabase.rpc("listar_responsaveis"); if (r.error) throw new Error("x"); return r.data ?? []; } });
  return (
    <main className="mx-auto max-w-3xl px-5 py-12">
      <h1 className="font-display text-3xl font-semibold text-primary">Configurações do Compliance</h1>
      <p className="mt-2 text-muted-foreground">Responsáveis são papéis. Indique o e-mail de quem ocupa cada papel.</p>
      <ul className="mt-6 space-y-3">{data.papeis.map((p) => <LinhaPapel key={p.papel} p={p} opcoes={resp.data ?? []} />)}</ul>
    </main>
  );
}

function LinhaPapel({ p, opcoes }: { p: Papel; opcoes: { email: string; nome: string }[] }) {
  const [descricao, setDescricao] = useState(p.descricao ?? "");
  const [email, setEmail] = useState(p.responsavel_email ?? "");
  const qc = useQueryClient();
  const salvar = useMutation({
    mutationFn: async () => checar(await supabase.from("compliance_papeis").update({ descricao: vazio(descricao), responsavel_email: vazio(email)?.toLowerCase() ?? null }).eq("papel", p.papel)),
    onSettled: () => qc.invalidateQueries({ queryKey: CHAVE_COMPLIANCE }),
  });
  const mudou = descricao !== (p.descricao ?? "") || email !== (p.responsavel_email ?? "");
  return (
    <li className="grid gap-2 rounded-lg border bg-card p-4 sm:grid-cols-[10rem_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
      <code className="text-xs text-muted-foreground">{p.papel}</code>
      <div className="space-y-1"><label className="text-xs" htmlFor={`d-${p.papel}`}>Descrição</label><Input id={`d-${p.papel}`} value={descricao} onChange={(e) => setDescricao(e.target.value)} /></div>
      <div className="space-y-1"><label className="text-xs" htmlFor={`e-${p.papel}`}>E-mail do responsável</label>
        <select id={`e-${p.papel}`} className={classeSelect} value={email} onChange={(e) => setEmail(e.target.value)}>
          <option value="">— sem responsável —</option>
          {email && !opcoes.some((o) => o.email === email) && <option value={email}>{email}</option>}
          {opcoes.map((o) => <option key={o.email} value={o.email}>{o.nome} ({o.email})</option>)}
        </select></div>
      <Button size="sm" disabled={!mudou || salvar.isPending} onClick={() => salvar.mutate()}>{salvar.isSuccess && !mudou ? "Salvo" : "Salvar"}</Button>
      {salvar.isError && <p role="alert" className="text-sm text-destructive sm:col-span-4">{salvar.error.message}</p>}
    </li>
  );
}
