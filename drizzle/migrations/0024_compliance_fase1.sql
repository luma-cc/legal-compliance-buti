CREATE OR REPLACE FUNCTION public.compliance_carimbar() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END $$;

CREATE TABLE public.compliance_papeis (
  papel text PRIMARY KEY,
  descricao text,
  responsavel_email text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.compliance_papeis TO authenticated;
GRANT ALL ON public.compliance_papeis TO service_role;
ALTER TABLE public.compliance_papeis ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Autorizados gerenciam papeis" ON public.compliance_papeis FOR ALL TO authenticated
  USING ((SELECT public.usuario_autorizado())) WITH CHECK ((SELECT public.usuario_autorizado()));
INSERT INTO public.compliance_papeis (papel, descricao) VALUES
  ('diretora_compliance', 'Diretora de Compliance'),
  ('analista_compliance_1', 'Analista de Compliance 1'),
  ('analista_compliance_2', 'Analista de Compliance 2');

CREATE TABLE public.compliance_obrigacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo_legado text UNIQUE,
  titulo text NOT NULL CHECK (length(btrim(titulo)) > 0),
  norma_origem text,
  orgaos text[] NOT NULL DEFAULT '{}' CHECK (orgaos <@ ARRAY['CVM','CMN/BCB','ANBIMA','Lei federal','Norma interna']::text[]),
  natureza text NOT NULL DEFAULT 'regulatoria' CHECK (natureza IN ('regulatoria','controle_interno')),
  tipo text NOT NULL DEFAULT 'periodica' CHECK (tipo IN ('periodica','estrutural')),
  periodicidade text CHECK (periodicidade IN ('mensal','trimestral','semestral','anual','bienal','eventual')),
  regra_prazo text,
  proximo_prazo date,
  responsavel_papel text REFERENCES public.compliance_papeis(papel) ON UPDATE CASCADE ON DELETE SET NULL,
  descricao text,
  ativa boolean NOT NULL DEFAULT true,
  ordem integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX compliance_obrigacoes_resp_idx ON public.compliance_obrigacoes (responsavel_papel);

CREATE TABLE public.compliance_obrigacoes_empresas (
  obrigacao_id uuid NOT NULL REFERENCES public.compliance_obrigacoes(id) ON DELETE CASCADE,
  sociedade_id uuid NOT NULL REFERENCES public.sociedades(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (obrigacao_id, sociedade_id)
);
CREATE INDEX compliance_obrigacoes_empresas_soc_idx ON public.compliance_obrigacoes_empresas (sociedade_id);

CREATE TABLE public.compliance_ocorrencias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo_legado text UNIQUE,
  obrigacao_id uuid REFERENCES public.compliance_obrigacoes(id) ON DELETE SET NULL,
  titulo text NOT NULL CHECK (length(btrim(titulo)) > 0),
  norma text,
  prazo date,
  responsavel_papel text REFERENCES public.compliance_papeis(papel) ON UPDATE CASCADE ON DELETE SET NULL,
  cumprido boolean,
  motivo_evidencia text,
  evidencia_url text,
  finalizada boolean NOT NULL DEFAULT false,
  finalizada_em timestamptz,
  origem text NOT NULL DEFAULT 'manual' CHECK (origem IN ('manual','gerada','importacao')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX compliance_ocorrencias_obrig_idx ON public.compliance_ocorrencias (obrigacao_id);
CREATE INDEX compliance_ocorrencias_resp_idx ON public.compliance_ocorrencias (responsavel_papel);
CREATE INDEX compliance_ocorrencias_prazo_idx ON public.compliance_ocorrencias (finalizada, prazo);

CREATE TABLE public.compliance_ocorrencias_empresas (
  ocorrencia_id uuid NOT NULL REFERENCES public.compliance_ocorrencias(id) ON DELETE CASCADE,
  sociedade_id uuid NOT NULL REFERENCES public.sociedades(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (ocorrencia_id, sociedade_id)
);
CREATE INDEX compliance_ocorrencias_empresas_soc_idx ON public.compliance_ocorrencias_empresas (sociedade_id);

CREATE TABLE public.compliance_politicas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo_legado text UNIQUE,
  titulo text NOT NULL CHECK (length(btrim(titulo)) > 0),
  categoria text CHECK (categoria IN ('Compliance','PLD/FT','Comercial','Pessoas','Gestão de risco','Investimentos','Segurança da informação','Operacional','Governança')),
  norma_base text,
  sugestao boolean NOT NULL DEFAULT false,
  justificativa_sugestao text,
  versao_atual text CHECK (versao_atual ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  proxima_revisao date,
  responsavel_papel text REFERENCES public.compliance_papeis(papel) ON UPDATE CASCADE ON DELETE SET NULL,
  arquivo_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX compliance_politicas_resp_idx ON public.compliance_politicas (responsavel_papel);

CREATE TABLE public.compliance_politicas_versoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  politica_id uuid NOT NULL REFERENCES public.compliance_politicas(id) ON DELETE CASCADE,
  versao text NOT NULL,
  data date,
  resumo text,
  autor text,
  aprovado_por text,
  link text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX compliance_politicas_versoes_pol_idx ON public.compliance_politicas_versoes (politica_id, data DESC);

CREATE TABLE public.compliance_politicas_empresas (
  politica_id uuid NOT NULL REFERENCES public.compliance_politicas(id) ON DELETE CASCADE,
  sociedade_id uuid NOT NULL REFERENCES public.sociedades(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (politica_id, sociedade_id)
);
CREATE INDEX compliance_politicas_empresas_soc_idx ON public.compliance_politicas_empresas (sociedade_id);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['compliance_obrigacoes','compliance_obrigacoes_empresas','compliance_ocorrencias','compliance_ocorrencias_empresas','compliance_politicas','compliance_politicas_versoes','compliance_politicas_empresas'] LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY "Autorizados gerenciam" ON public.%I FOR ALL TO authenticated USING ((SELECT public.usuario_autorizado())) WITH CHECK ((SELECT public.usuario_autorizado()))', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['compliance_papeis','compliance_obrigacoes','compliance_obrigacoes_empresas','compliance_ocorrencias','compliance_ocorrencias_empresas','compliance_politicas','compliance_politicas_versoes','compliance_politicas_empresas'] LOOP
    EXECUTE format('CREATE TRIGGER carimbar BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.compliance_carimbar()', t);
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.compliance_validar_ocorrencia() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.finalizada THEN
    IF NEW.cumprido IS NULL THEN RAISE EXCEPTION 'Finalizar exige informar se foi cumprido.'; END IF;
    IF NEW.cumprido = false AND coalesce(btrim(NEW.motivo_evidencia), '') = '' THEN RAISE EXCEPTION 'Finalizar como não cumprida exige o motivo.'; END IF;
    IF TG_OP = 'INSERT' OR NOT OLD.finalizada THEN NEW.finalizada_em := coalesce(NEW.finalizada_em, now()); END IF;
  ELSE
    NEW.finalizada_em := NULL;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER validar BEFORE INSERT OR UPDATE ON public.compliance_ocorrencias FOR EACH ROW EXECUTE FUNCTION public.compliance_validar_ocorrencia();

ALTER TABLE public.tarefas DROP CONSTRAINT tarefas_origem_tipo_check;
ALTER TABLE public.tarefas ADD CONSTRAINT tarefas_origem_tipo_check CHECK (origem_tipo IN ('manual','contrato','procuracao','agenda','processo','familia','obrigacao','politica'));