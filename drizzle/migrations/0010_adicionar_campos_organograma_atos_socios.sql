ALTER TABLE public.atos_societarios
  ADD COLUMN altera_participacao boolean NOT NULL DEFAULT false;

ALTER TABLE public.socios
  ADD COLUMN rotulo_organograma text;