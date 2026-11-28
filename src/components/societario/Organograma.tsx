import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { Link } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Info, Printer, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { organogramaQuery, type DadosOrganograma } from '@/lib/societario/organograma-query';
import { identidadePessoa, percentualSocio } from '@/lib/societario/organograma';
import { composicaoOrganograma, formatarMesAno, posicionarOrganogramaVisual, referenciaOrganograma, relacionadosOrganograma, tituloArquivoOrganograma, type NoVisual } from '@/lib/societario/organograma-visual';
import { ConteudoCartao, OrganogramaDiagrama } from './OrganogramaDiagrama';
import { OrganogramaImpressao } from './OrganogramaImpressao';
import { ROTAS_LEGAL } from '@/config/rotas';

export function Organograma() {
  const { data } = useSuspenseQuery(organogramaQuery);
  const { grafo } = data;
  const composicao = useMemo(() => composicaoOrganograma(data.sociedades, data.socios), [data.sociedades, data.socios]);
  const referencia = useMemo(() => referenciaOrganograma(data.atos, data.sociedades), [data.atos, data.sociedades]);
  const [incluirDocumentos, setIncluirDocumentos] = useState(true);
  const [incluirComposicao, setIncluirComposicao] = useState(true);
  const [composicaoDialogo, setComposicaoDialogo] = useState(false);
  const [composicaoImpressao, setComposicaoImpressao] = useState(false);
  const [destacado, setDestacado] = useState<string | null>(null);
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [dialogoImpressao, setDialogoImpressao] = useState(false);
  const [mesDialogo, setMesDialogo] = useState(referencia.chave);
  const [incluirDialogo, setIncluirDialogo] = useState(true);
  const [periodoImpressao, setPeriodoImpressao] = useState(referencia.periodo);
  const [incluirImpressao, setIncluirImpressao] = useState(true);
  const [geradoEm, setGeradoEm] = useState(() => new Date());
  const desenho = useMemo(() => posicionarOrganogramaVisual(grafo, false, { composicao, incluirComposicao, incluirDocumentos }), [grafo, composicao, incluirComposicao, incluirDocumentos]);
  const impressao = useMemo(() => posicionarOrganogramaVisual(grafo, true, { composicao, incluirComposicao: composicaoImpressao, incluirDocumentos: incluirImpressao }), [grafo, composicao, composicaoImpressao, incluirImpressao]);
  const tituloOriginal = useRef<string | null>(null);
  const destacados = useMemo(() => relacionadosOrganograma(grafo, destacado), [grafo, destacado]);
  const noSelecionado = desenho.nos.find(n => n.id === selecionado);

  useEffect(() => {
    function restaurar() {
      if (tituloOriginal.current != null) { document.title = tituloOriginal.current; tituloOriginal.current = null; }
    }
    window.addEventListener('afterprint', restaurar);
    return () => { window.removeEventListener('afterprint', restaurar); restaurar(); };
  }, []);

  function abrirImpressao() {
    setComposicaoDialogo(false); setMesDialogo(referencia.chave); setIncluirDialogo(incluirDocumentos); setDialogoImpressao(true);
  }

  function confirmarImpressao(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!mesDialogo) return;
    tituloOriginal.current = document.title;
    flushSync(() => {
      setComposicaoImpressao(composicaoDialogo); setPeriodoImpressao(formatarMesAno(mesDialogo)); setIncluirImpressao(incluirDialogo);
      setGeradoEm(new Date()); setDialogoImpressao(false);
    });
    document.title = tituloArquivoOrganograma(mesDialogo);
    try { window.print(); } finally {
      if (tituloOriginal.current != null) { document.title = tituloOriginal.current; tituloOriginal.current = null; }
    }
  }

  return <main className="organograma-page w-full px-5 py-8">
    <div className="organograma-controles mb-5 flex flex-wrap items-center gap-x-5 gap-y-3">
      <div className="mr-auto">
        <h1 className="font-display text-2xl font-semibold text-primary">Organograma</h1>
        <p className="mt-1 text-sm text-muted-foreground">Participações societárias e relações entre sócios e sociedades.</p>
      </div>
      <div className="flex items-center gap-2">
        <Switch id="mostrar-documentos" checked={incluirDocumentos} onCheckedChange={setIncluirDocumentos} />
        <Label htmlFor="mostrar-documentos" className="cursor-pointer">Mostrar CPF/CNPJ</Label>
      </div>
      <div className="flex items-center gap-2"><Switch id="mostrar-composicao" checked={incluirComposicao} onCheckedChange={setIncluirComposicao} /><Label htmlFor="mostrar-composicao" className="cursor-pointer">Mostrar composição nos cartões</Label></div>
      <Button onClick={abrirImpressao} disabled={!grafo.nos.length}><Printer />Gerar PDF</Button>
    </div>

    <div className="organograma-tela">
      <div className="organograma-atualizacao">
        <span>Última alteração: <strong>{referencia.periodo}</strong>{referencia.semAto && <span className="organograma-sem-referencia"> · sem ato de referência</span>}</span>
        <span className="organograma-info" tabIndex={0} aria-label={`Fonte da data: ${referencia.fonte}`}>
          <Info aria-hidden="true" />
          <span role="tooltip">{referencia.fonte}</span>
        </span>
      </div>
      <div className="organograma-legenda" aria-label="Legenda das cores">
        <span data-cor="azul">Sociedades do grupo</span><span data-cor="cinza">Pessoas e externas</span><span data-cor="verde">Associados e minoritários</span>
      </div>
      <div className={noSelecionado ? 'organograma-grade-com-painel' : ''}>
        <div className="organograma-fundo">
          {grafo.nos.length ? <>
            <div className="organograma-desktop organograma-scroll">
              <OrganogramaDiagrama layout={desenho} incluirDocumentos={incluirDocumentos} destacados={destacados} aoPassar={setDestacado} aoSelecionar={setSelecionado} />
            </div>
            <div className="organograma-mobile">
              {desenho.camadas.map((camada, indice) => <section key={camada.camada} className="organograma-camada-mobile">
                <h2>Camada {indice + 1}</h2>
                <div>{camada.nos.map(no => {
                  const participacoes = desenho.ligacoes.filter(l => l.origem === no.id);
                  return <button key={no.id} type="button" data-cor={no.cor} className="organograma-cartao-lista" onClick={() => setSelecionado(no.id)} aria-label={`Detalhes de ${no.nome}`}>
                    <ConteudoCartao no={no} incluirDocumentos={incluirDocumentos} />
                    {participacoes.map(l => <span key={l.id} className="organograma-participacao-mobile">→ {desenho.nos.find(n => n.id === l.destino)?.nome} · {l.percentual}</span>)}
                  </button>;
                })}</div>
              </section>)}
            </div>
          </> : <p className="organograma-vazio text-sm text-muted-foreground">Nenhuma participação societária cadastrada para o organograma.</p>}
        </div>
        {noSelecionado && <PainelDetalhes no={noSelecionado} dados={data} incluirDocumentos={incluirDocumentos} aoFechar={() => setSelecionado(null)} />}
      </div>
    </div>

    <Dialog open={dialogoImpressao} onOpenChange={setDialogoImpressao}>
      <DialogContent className="organograma-dialogo-impressao sm:max-w-md">
        <form onSubmit={confirmarImpressao} className="space-y-4">
          <DialogHeader>
            <DialogTitle className="font-display text-primary">Gerar organograma em PDF</DialogTitle>
            <DialogDescription>Revise o período e os documentos antes de abrir a impressão.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="mes-referencia">Mês/ano de referência</Label>
            <Input id="mes-referencia" type="month" required value={mesDialogo} onChange={e => setMesDialogo(e.target.value)} />
            <p className="text-xs text-muted-foreground">Origem: {referencia.fonte}</p>
          </div>
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={incluirDialogo} onCheckedChange={v => setIncluirDialogo(v === true)} />Incluir CPF/CNPJ</label>
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={composicaoDialogo} onCheckedChange={v => setComposicaoDialogo(v === true)} />Incluir composição nos cartões</label>
          <p className="rounded-md bg-secondary p-3 text-xs text-secondary-foreground">Na janela de impressão, escolha Salvar como PDF e marque Gráficos de segundo plano.</p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDialogoImpressao(false)}>Cancelar</Button>
            <Button type="submit"><Printer />Gerar PDF</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <OrganogramaImpressao layout={impressao} periodo={periodoImpressao} incluirDocumentos={incluirImpressao} geradoEm={geradoEm} />
  </main>;
}

function PainelDetalhes({ no, dados, incluirDocumentos, aoFechar }: { no: NoVisual; dados: DadosOrganograma; incluirDocumentos: boolean; aoFechar: () => void }) {
  const sociedade = dados.sociedades.find(s => s.id === no.id);
  const sociosSociedade = sociedade ? dados.socios.filter(s => s.sociedade_id === sociedade.id) : [];
  const participacoesPessoa = no.id.startsWith('pessoa:') ? dados.socios.filter(s => identidadePessoa(s) === no.id) : [];
  const alertas = sociedade ? dados.alertas.filter(a => a.sociedade_id === sociedade.id && !a.resolvido) : [];
  return <aside className="organograma-painel" aria-label={`Detalhes de ${no.nome}`}>
    <div className="flex items-start justify-between gap-3">
      <div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{sociedade ? 'Sociedade' : 'Pessoa / grupo'}</p><h2 className="mt-1 font-display text-lg font-semibold text-primary">{sociedade?.nome ?? no.nome}</h2></div>
      <Button type="button" variant="ghost" size="icon" onClick={aoFechar} aria-label="Fechar detalhes"><X /></Button>
    </div>
    {sociedade ? <div className="mt-5 space-y-5 text-sm">
      <dl className="space-y-2">
        <div><dt className="font-medium">Nome</dt><dd className="text-muted-foreground">{sociedade.nome}</dd></div>
        {incluirDocumentos && <div><dt className="font-medium">CNPJ</dt><dd className="text-muted-foreground">{sociedade.cnpj || '—'}</dd></div>}
      </dl>
      <section><h3 className="font-display text-sm font-semibold text-primary">Sócios</h3>
        {sociosSociedade.length ? <ul className="mt-2 space-y-2">{sociosSociedade.map(s => {
          const socia = s.sociedade_socia_id ? dados.sociedades.find(x => x.id === s.sociedade_socia_id) : undefined;
          return <li key={s.id} className="rounded-md border p-2"><p className="font-medium">{socia?.nome ?? s.nome}</p><p className="text-xs text-muted-foreground">Quotas: {s.quotas || '—'} · {percentualSocio(s, dados.socios)}</p></li>;
        })}</ul> : <p className="mt-2 text-muted-foreground">Nenhum sócio cadastrado.</p>}
      </section>
      <section><h3 className="font-display text-sm font-semibold text-primary">Alertas pendentes</h3>
        {alertas.length ? <ul className="mt-2 space-y-2">{alertas.map(a => <li key={a.id} className="rounded-md border border-destructive/40 bg-destructive/5 p-2 text-xs">{a.texto}</li>)}</ul> : <p className="mt-2 text-muted-foreground">Nenhum alerta pendente.</p>}
      </section>
      {no.sociedadeId && <Link to={ROTAS_LEGAL.contratosSociais} search={{ sociedade: no.sociedadeId }} className="inline-flex text-sm font-medium text-accent hover:underline">Abrir Contratos sociais</Link>}
    </div> : <div className="mt-5 space-y-5 text-sm">
      {incluirDocumentos && <div><p className="font-medium">Documento</p><p className="text-muted-foreground">{no.documento || '—'}</p></div>}
      <section><h3 className="font-display text-sm font-semibold text-primary">Participações</h3>
        {participacoesPessoa.length ? <ul className="mt-2 space-y-2">{participacoesPessoa.map(s => {
          const destino = dados.sociedades.find(x => x.id === s.sociedade_id);
          return <li key={s.id} className="rounded-md border p-2"><p className="font-medium">{s.nome}</p><p className="text-xs text-muted-foreground">{destino?.nome ?? 'Sociedade'} · Quotas: {s.quotas || '—'} · {percentualSocio(s, dados.socios)}</p></li>;
        })}</ul> : <p className="mt-2 text-muted-foreground">Nenhuma participação cadastrada.</p>}
      </section>
    </div>}
  </aside>;
}
