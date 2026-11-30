import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
export type LeituraContrato = Tables<"leituras_ia_contratos">;
export const CHAVE_FASE2 = ["contratos-fase2"] as const;
export const fase2Query = queryOptions({ queryKey: CHAVE_FASE2, queryFn: async () => {
  const [config, leituras] = await Promise.all([
    supabase.from("configuracoes_app").select("valor,atualizado_em").eq("chave", "ia_contratos_habilitada").maybeSingle(),
    supabase.from("leituras_ia_contratos").select("*").order("criado_em", { ascending: false }).limit(200),
  ]);
  if (config.error || leituras.error) throw new Error("Não foi possível carregar as configurações de leitura.");
  return { habilitada: config.data?.valor === "true", leituras: leituras.data ?? [] };
} });