import { fallback } from "@tanstack/zod-adapter";
import { z } from "zod";

export const buscaContratos = z.object({
  abrir: fallback(z.string().optional(), undefined),
  busca: fallback(z.string().optional(), undefined),
  empresa: fallback(z.string().optional(), undefined),
  status: fallback(z.string().optional(), undefined),
  tipo: fallback(z.string().optional(), undefined),
  compliance: fallback(z.string().optional(), undefined),
  revisar: fallback(z.boolean().optional(), undefined),
  semdoc: fallback(z.boolean().optional(), undefined),
});
