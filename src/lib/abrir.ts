import { useEffect, useState } from "react";

/** ?abrir=<id> deep link: RLS hides rows the user cannot read, so "missing" and "no access" look the same. */
export type ResultadoAbrir = "nenhum" | "encontrado" | "ausente";
export const AVISO_ABRIR = "O item indicado não foi encontrado ou você não tem acesso a ele. Mostrando a lista.";

export function resolverAbrir(id: string | undefined, ids: Iterable<string>): ResultadoAbrir {
  if (!id) return "nenhum";
  for (const x of ids) if (x === id) return "encontrado";
  return "ausente";
}

/** Opens the record once, then removes the param so closing the record does not reopen it. */
export function useAbrirFicha(abrir: string | undefined, ids: Iterable<string>, aoEncontrar: (id: string) => void, limpar?: () => void) {
  const [aviso, setAviso] = useState<string | null>(null);
  const [alvo, setAlvo] = useState<string | null>(null);
  const r = resolverAbrir(abrir, ids);
  useEffect(() => {
    if (!abrir || r === "nenhum") return;
    if (r === "encontrado") { setAviso(null); setAlvo(abrir); aoEncontrar(abrir); }
    else { setAlvo(null); setAviso(AVISO_ABRIR); }
    limpar?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abrir, r]);
  return { aviso, alvo };
}
