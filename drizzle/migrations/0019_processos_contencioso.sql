CREATE TABLE public.processos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo_legado text UNIQUE,
  titulo text NOT NULL,
  tipo text NOT NULL DEFAULT 'judicial' CHECK (tipo IN ('judicial','administrativo','inpi','policial','arbitragem','outro')),
  area text CHECK (area IN ('civel','tributario','trabalhista','regulatorio','propriedade_intelectual','criminal','outro')),
  numero text, tribunal text, orgao text, classe text,
  polo text CHECK (polo IN ('ativo','passivo','interessado')),
  parte_processo text, contraria text, objeto text,
  valor_causa numeric(15,2), valor_risco numeric(15,2),
  risco text CHECK (risco IN ('provavel','possivel','remoto','na')),
  status text NOT NULL DEFAULT 'andamento' CHECK (status IN ('andamento','aguardando','suspenso','sentenciado','recurso','transitado','encerrado')),
  abertura date, escritorio text, responsavel text, pasta text, origem text, revisar_motivo text,
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_por uuid
);
CREATE TABLE public.processos_empresas (
  processo_id uuid NOT NULL REFERENCES public.processos(id) ON DELETE CASCADE,
  sociedade_id uuid NOT NULL REFERENCES public.sociedades(id),
  PRIMARY KEY (processo_id, sociedade_id)
);
CREATE INDEX processos_empresas_sociedade_idx ON public.processos_empresas(sociedade_id);
CREATE TABLE public.processos_prazos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  processo_id uuid NOT NULL REFERENCES public.processos(id) ON DELETE CASCADE,
  data date NOT NULL, descricao text, cumprido_em date,
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX processos_prazos_processo_idx ON public.processos_prazos(processo_id);
CREATE TABLE public.processos_andamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  processo_id uuid NOT NULL REFERENCES public.processos(id) ON DELETE CASCADE,
  data date, tipo text, texto text, resumo text, fonte text,
  novo boolean NOT NULL DEFAULT true,
  djen_id text, link text, destinatarios text,
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX processos_andamentos_processo_idx ON public.processos_andamentos(processo_id, data DESC);
CREATE TABLE public.processos_andamentos_comentarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  andamento_id uuid NOT NULL REFERENCES public.processos_andamentos(id) ON DELETE CASCADE,
  data timestamptz NOT NULL DEFAULT now(),
  texto text NOT NULL,
  autor text DEFAULT (auth.jwt() ->> 'email')
);
CREATE INDEX processos_comentarios_andamento_idx ON public.processos_andamentos_comentarios(andamento_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.processos, public.processos_empresas, public.processos_prazos, public.processos_andamentos, public.processos_andamentos_comentarios TO authenticated;
GRANT ALL ON public.processos, public.processos_empresas, public.processos_prazos, public.processos_andamentos, public.processos_andamentos_comentarios TO service_role;

ALTER TABLE public.processos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.processos_empresas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.processos_prazos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.processos_andamentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.processos_andamentos_comentarios ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Autorizados gerenciam processos" ON public.processos FOR ALL TO authenticated USING ((SELECT public.usuario_autorizado())) WITH CHECK ((SELECT public.usuario_autorizado()));
CREATE POLICY "Autorizados gerenciam empresas dos processos" ON public.processos_empresas FOR ALL TO authenticated USING ((SELECT public.usuario_autorizado())) WITH CHECK ((SELECT public.usuario_autorizado()));
CREATE POLICY "Autorizados gerenciam prazos" ON public.processos_prazos FOR ALL TO authenticated USING ((SELECT public.usuario_autorizado())) WITH CHECK ((SELECT public.usuario_autorizado()));
CREATE POLICY "Autorizados gerenciam andamentos" ON public.processos_andamentos FOR ALL TO authenticated USING ((SELECT public.usuario_autorizado())) WITH CHECK ((SELECT public.usuario_autorizado()));
CREATE POLICY "Autorizados gerenciam comentarios" ON public.processos_andamentos_comentarios FOR ALL TO authenticated USING ((SELECT public.usuario_autorizado())) WITH CHECK ((SELECT public.usuario_autorizado()));

CREATE FUNCTION public.carimbar_processo() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.atualizado_em := now(); NEW.atualizado_por := auth.uid(); RETURN NEW; END $$;
CREATE TRIGGER processos_carimbo BEFORE INSERT OR UPDATE ON public.processos FOR EACH ROW EXECUTE FUNCTION public.carimbar_processo();