CREATE TABLE public.organograma_posicoes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 no_chave text NOT NULL UNIQUE,
 camada numeric NOT NULL,
 coluna numeric NOT NULL,
 atualizado_em timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.organograma_posicoes TO authenticated;
GRANT ALL ON public.organograma_posicoes TO service_role;
ALTER TABLE public.organograma_posicoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Autorizados gerenciam posicoes" ON public.organograma_posicoes FOR ALL TO authenticated USING ((select public.usuario_autorizado())) WITH CHECK ((select public.usuario_autorizado()));
ALTER TABLE public.socios ADD COLUMN nome_exibicao text;
CREATE FUNCTION public.atualizar_posicao_organograma() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN NEW.atualizado_em = now(); RETURN NEW; END; $$;
CREATE TRIGGER atualizar_posicao BEFORE UPDATE ON public.organograma_posicoes FOR EACH ROW EXECUTE FUNCTION public.atualizar_posicao_organograma();