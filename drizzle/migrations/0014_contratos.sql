CREATE TABLE public.contratos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo text NOT NULL UNIQUE,
  contraparte text NOT NULL,
  razao_social text,
  cnpj_contraparte text,
  categoria text NOT NULL CHECK (categoria IN ('fornecedor','parceria','mfo','distribuicao','gente')),
  subcategoria text,
  tipo text NOT NULL CHECK (tipo IN ('Cliente','Parceiro','Fornecedor','Distribuidor','Colaborador','Outro')),
  objeto text,
  resumo text,
  inicio date,
  fim date,
  vencimento_tipo text CHECK (vencimento_tipo IN ('determinado','indeterminado')),
  vencimento date,
  renovacao text CHECK (renovacao IN ('automatica','nao','prazo','nao_aplica')),
  renovacao_meses integer,
  aviso text,
  aviso_dias integer,
  reajuste text,
  multa text,
  exclusividade text,
  status_manual text CHECK (status_manual IN ('em_negociacao','suspenso','encerrado')),
  compliance_aprovado text CHECK (compliance_aprovado IN ('sim','pendente','nao')),
  compliance_risco text CHECK (compliance_risco IN ('baixo','medio','alto')),
  compliance_data date,
  compliance_fonte text,
  obs text,
  origem text,
  fonte_dados text,
  empresas_confirmadas boolean NOT NULL DEFAULT false,
  analisado_ia_em timestamptz,
  pasta_uri text,
  pasta_web text,
  revisar_motivo text,
  dado_pessoal boolean NOT NULL DEFAULT false,
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.contratos_empresas (
  contrato_id uuid NOT NULL REFERENCES public.contratos(id) ON DELETE CASCADE,
  sociedade_id uuid NOT NULL REFERENCES public.sociedades(id),
  PRIMARY KEY (contrato_id, sociedade_id)
);
CREATE INDEX contratos_empresas_sociedade_idx ON public.contratos_empresas(sociedade_id);
CREATE TABLE public.contratos_aditivos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contrato_id uuid NOT NULL REFERENCES public.contratos(id) ON DELETE CASCADE,
  ordem integer,
  data_texto text,
  quatro_palavras text,
  titulo text,
  arquivo_uri text,
  fonte text
);
CREATE INDEX contratos_aditivos_contrato_idx ON public.contratos_aditivos(contrato_id);
CREATE TABLE public.contratos_arquivos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contrato_id uuid NOT NULL REFERENCES public.contratos(id) ON DELETE CASCADE,
  ordem integer,
  nome text,
  tipo text CHECK (tipo IN ('contrato','aditivo','reajuste','distrato','anexo','minuta','renovacao')),
  data_texto text,
  uri text,
  web text
);
CREATE INDEX contratos_arquivos_contrato_idx ON public.contratos_arquivos(contrato_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.contratos, public.contratos_empresas, public.contratos_aditivos, public.contratos_arquivos TO authenticated;
GRANT ALL ON public.contratos, public.contratos_empresas, public.contratos_aditivos, public.contratos_arquivos TO service_role;

ALTER TABLE public.contratos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contratos_empresas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contratos_aditivos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contratos_arquivos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Autorizados gerenciam contratos" ON public.contratos FOR ALL TO authenticated
  USING ((SELECT public.usuario_autorizado())) WITH CHECK ((SELECT public.usuario_autorizado()));
CREATE POLICY "Autorizados gerenciam empresas dos contratos" ON public.contratos_empresas FOR ALL TO authenticated
  USING ((SELECT public.usuario_autorizado())) WITH CHECK ((SELECT public.usuario_autorizado()));
CREATE POLICY "Autorizados gerenciam aditivos" ON public.contratos_aditivos FOR ALL TO authenticated
  USING ((SELECT public.usuario_autorizado())) WITH CHECK ((SELECT public.usuario_autorizado()));
CREATE POLICY "Autorizados gerenciam arquivos dos contratos" ON public.contratos_arquivos FOR ALL TO authenticated
  USING ((SELECT public.usuario_autorizado())) WITH CHECK ((SELECT public.usuario_autorizado()));

CREATE OR REPLACE FUNCTION public.marcar_atualizado_em() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.atualizado_em := now(); RETURN NEW; END $$;
CREATE TRIGGER contratos_atualizado_em BEFORE UPDATE ON public.contratos
  FOR EACH ROW EXECUTE FUNCTION public.marcar_atualizado_em();