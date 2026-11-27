ALTER TABLE public.sociedades
  ADD COLUMN IF NOT EXISTS externa boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS ordem_organograma integer,
  ADD COLUMN IF NOT EXISTS camada_organograma integer;
COMMENT ON COLUMN public.sociedades.externa IS 'true = empresa fora do grupo, exibida apenas no Organograma';
ALTER TABLE public.socios
  ADD COLUMN IF NOT EXISTS documento text,
  ADD COLUMN IF NOT EXISTS mostrar_no_organograma boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS cor_organograma text,
  ADD COLUMN IF NOT EXISTS ordem_organograma integer,
  ADD COLUMN IF NOT EXISTS camada_organograma integer;
ALTER TABLE public.socios ALTER COLUMN percentual DROP NOT NULL;
ALTER TABLE public.socios ADD CONSTRAINT socios_cor_organograma_check
  CHECK (cor_organograma IS NULL OR cor_organograma IN ('azul','cinza','verde'));
COMMENT ON COLUMN public.socios.percentual IS 'Pontos percentuais (47.4 = 47,4%); sobrepõe o cálculo por quotas';