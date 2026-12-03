CREATE TABLE public.wealth_guia_temas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo text NOT NULL UNIQUE CHECK (length(btrim(codigo)) > 0),
  ordem integer NOT NULL DEFAULT 0,
  titulo text NOT NULL CHECK (length(btrim(titulo)) > 0),
  resumo text, base_legal text, explicacao text, pergunta text, resposta text,
  revisado_em date,
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_por uuid
);
CREATE TABLE public.wealth_textos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chave text NOT NULL UNIQUE CHECK (length(btrim(chave)) > 0),
  grupo text NOT NULL CHECK (grupo IN ('aviso','estudar','alerta','sucessao','cenario','ia')),
  aba text, secao text,
  nivel text CHECK (nivel IN ('critico','atencao','informacao')),
  texto text NOT NULL DEFAULT '',
  tema_codigo text,
  ordem integer NOT NULL DEFAULT 0,
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_por uuid,
  CHECK (nivel IS NULL OR grupo = 'alerta')
);
CREATE INDEX wealth_guia_temas_ordem_idx ON public.wealth_guia_temas (ordem);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['wealth_guia_temas','wealth_textos'] LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY "Autorizados gerenciam %s" ON public.%I FOR ALL TO authenticated USING ((SELECT public.usuario_autorizado())) WITH CHECK ((SELECT public.usuario_autorizado()))', t, t);
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.carimbar_wealth_guia()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.atualizado_em := now();
  NEW.atualizado_por := auth.uid();
  RETURN NEW;
END $$;
CREATE TRIGGER wealth_guia_temas_carimbar BEFORE INSERT OR UPDATE ON public.wealth_guia_temas FOR EACH ROW EXECUTE FUNCTION public.carimbar_wealth_guia();
CREATE TRIGGER wealth_textos_carimbar BEFORE INSERT OR UPDATE ON public.wealth_textos FOR EACH ROW EXECUTE FUNCTION public.carimbar_wealth_guia();