import { fallback } from "@tanstack/zod-adapter";
import { z } from "zod";

/** Only the record id travels in the URL (LGPD). */
export const buscaFamilias = z.object({ abrir: fallback(z.string().optional(), undefined) });
/** Study guide: only the topic code. */
export const buscaGuia = z.object({ tema: fallback(z.string().optional(), undefined) });
