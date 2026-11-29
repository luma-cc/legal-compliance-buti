ALTER TABLE public.organograma_posicoes ADD COLUMN atualizado_por uuid DEFAULT auth.uid();
CREATE OR REPLACE FUNCTION public.atualizar_posicao_organograma() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN NEW.atualizado_em = now(); NEW.atualizado_por = auth.uid(); RETURN NEW; END; $$;
DROP TRIGGER IF EXISTS atualizar_posicao ON public.organograma_posicoes;
CREATE TRIGGER atualizar_posicao BEFORE INSERT OR UPDATE ON public.organograma_posicoes FOR EACH ROW EXECUTE FUNCTION public.atualizar_posicao_organograma();