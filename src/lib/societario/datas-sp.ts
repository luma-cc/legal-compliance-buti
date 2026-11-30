/** Data de hoje (AAAA-MM-DD) no fuso America/Sao_Paulo. */
export function hojeSP(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);
}

/** Diferença em dias de calendário entre duas datas ISO (b − a). */
export function diasEntre(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** Soma anos a uma data ISO; 29/02 vira 28/02 em ano não bissexto. */
export function somarAnos(iso: string, anos: number): string {
  const [a, m, d] = iso.split("-").map(Number) as [number, number, number];
  const ano = a + anos;
  const ultimo = new Date(Date.UTC(ano, m, 0)).getUTCDate();
  return `${ano}-${String(m).padStart(2, "0")}-${String(Math.min(d, ultimo)).padStart(2, "0")}`;
}
