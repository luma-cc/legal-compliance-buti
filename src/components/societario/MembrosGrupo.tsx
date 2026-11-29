import type { SocioOrganograma } from '@/lib/societario/organograma';

export function MembrosGrupo({ membros }: { membros: SocioOrganograma[] }) {
  return <ul className="mt-2 space-y-1 text-xs text-muted-foreground" aria-label="Membros do grupo">
    {membros.map(membro => <li key={membro.id}>{membro.nome} · Quotas: {membro.quotas || '—'}</li>)}
  </ul>;
}