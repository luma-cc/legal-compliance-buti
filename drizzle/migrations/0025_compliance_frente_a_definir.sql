ALTER TABLE public.compliance_obrigacoes ADD COLUMN frente text NOT NULL DEFAULT 'gestora' CHECK (frente IN ('gestora','mfo','assessoria','correspondente'));
ALTER TABLE public.compliance_obrigacoes ALTER COLUMN frente DROP DEFAULT;
ALTER TABLE public.compliance_ocorrencias ADD COLUMN frente text NOT NULL DEFAULT 'gestora' CHECK (frente IN ('gestora','mfo','assessoria','correspondente'));
ALTER TABLE public.compliance_ocorrencias ALTER COLUMN frente DROP DEFAULT;
CREATE INDEX compliance_obrigacoes_frente_idx ON public.compliance_obrigacoes (frente);
CREATE INDEX compliance_ocorrencias_frente_idx ON public.compliance_ocorrencias (frente);
ALTER TABLE public.compliance_obrigacoes DROP CONSTRAINT compliance_obrigacoes_periodicidade_check;
ALTER TABLE public.compliance_obrigacoes ADD CONSTRAINT compliance_obrigacoes_periodicidade_check CHECK (periodicidade IN ('mensal','trimestral','semestral','anual','bienal','eventual','a_definir'));