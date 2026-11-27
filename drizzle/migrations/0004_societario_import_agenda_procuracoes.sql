ALTER TABLE public.sociedades ADD COLUMN IF NOT EXISTS vigente_texto text, ADD COLUMN IF NOT EXISTS pasta_url text, ADD COLUMN IF NOT EXISTS pasta_uri text;
ALTER TABLE public.atos_societarios ADD COLUMN IF NOT EXISTS fonte text, ADD COLUMN IF NOT EXISTS arquivo_uri text;

CREATE TABLE public.agenda_societaria (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo text UNIQUE,
  sociedade_id uuid REFERENCES public.sociedades(id) ON DELETE SET NULL,
  titulo text, data date, base text, recorrencia text, responsavel text, status text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX agenda_societaria_sociedade_id_idx ON public.agenda_societaria (sociedade_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agenda_societaria TO authenticated;
GRANT ALL ON public.agenda_societaria TO service_role;
ALTER TABLE public.agenda_societaria ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Autorizados gerenciam agenda" ON public.agenda_societaria FOR ALL TO authenticated
  USING ((SELECT public.usuario_autorizado())) WITH CHECK ((SELECT public.usuario_autorizado()));

CREATE TABLE public.agenda_observacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agenda_id uuid NOT NULL REFERENCES public.agenda_societaria(id) ON DELETE CASCADE,
  data date, texto text
);
CREATE INDEX agenda_observacoes_agenda_id_idx ON public.agenda_observacoes (agenda_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agenda_observacoes TO authenticated;
GRANT ALL ON public.agenda_observacoes TO service_role;
ALTER TABLE public.agenda_observacoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Autorizados gerenciam observacoes da agenda" ON public.agenda_observacoes FOR ALL TO authenticated
  USING ((SELECT public.usuario_autorizado())) WITH CHECK ((SELECT public.usuario_autorizado()));

CREATE TABLE public.procuracoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo text UNIQUE,
  direcao text, emissao date, instrumento text, irrevogavel boolean, limite boolean, limite_texto text,
  outorgado text, outorgante text, sigla_outorgante text, poderes text, status text,
  substabelece boolean, validade date, validade_texto text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.procuracoes TO authenticated;
GRANT ALL ON public.procuracoes TO service_role;
ALTER TABLE public.procuracoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Autorizados gerenciam procuracoes" ON public.procuracoes FOR ALL TO authenticated
  USING ((SELECT public.usuario_autorizado())) WITH CHECK ((SELECT public.usuario_autorizado()));

CREATE TABLE public.procuracoes_observacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  procuracao_id uuid NOT NULL REFERENCES public.procuracoes(id) ON DELETE CASCADE,
  data date, texto text
);
CREATE INDEX procuracoes_observacoes_procuracao_id_idx ON public.procuracoes_observacoes (procuracao_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.procuracoes_observacoes TO authenticated;
GRANT ALL ON public.procuracoes_observacoes TO service_role;
ALTER TABLE public.procuracoes_observacoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Autorizados gerenciam observacoes de procuracoes" ON public.procuracoes_observacoes FOR ALL TO authenticated
  USING ((SELECT public.usuario_autorizado())) WITH CHECK ((SELECT public.usuario_autorizado()));