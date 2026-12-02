import { fallback } from "@tanstack/zod-adapter";
import { z } from "zod";

const texto = () => fallback(z.string().optional(), undefined);
export const buscaProcessos = z.object({
  busca: texto(), empresa: texto(), tipo: texto(), area: texto(), status: texto(), risco: texto(), polo: texto(),
  abertos: fallback(z.boolean().optional(), undefined),
});
