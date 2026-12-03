CREATE TABLE public.wealth_familias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo text NOT NULL UNIQUE,
  nome text NOT NULL CHECK (length(btrim(nome)) > 0),
  responsavel text,
  cliente_ref text,
  exemplo boolean NOT NULL DEFAULT false,
  titular_nome text,
  titular_nascimento date,
  titular_regime text CHECK (titular_regime IN ('parcial','universal','convencional','obrigatoria','participacao','solteiro')),
  titular_uf text CHECK (titular_uf ~ '^[A-Z]{2}$'),
  titular_residencia_fiscal text,
  titular_estado_civil text,
  titular_profissao text,
  testamento boolean NOT NULL DEFAULT false,
  pacto boolean NOT NULL DEFAULT false,
  premissas jsonb NOT NULL DEFAULT '{"honorarios":6,"custas":1.5}'::jsonb,
  aliquotas jsonb NOT NULL DEFAULT '{"MG":5,"SP":4}'::jsonb,
  premissas2 jsonb NOT NULL DEFAULT '{}'::jsonb,
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_por uuid
);
CREATE TABLE public.wealth_membros (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  familia_id uuid NOT NULL REFERENCES public.wealth_familias(id) ON DELETE CASCADE,
  nome text,
  parentesco text NOT NULL DEFAULT 'filho' CHECK (parentesco IN ('conjuge','companheiro','filho','filho_outra','pai','mae','irmao','neto','outro')),
  nascimento date,
  incapaz boolean NOT NULL DEFAULT false,
  ordem integer NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX wealth_membros_um_conjuge ON public.wealth_membros (familia_id) WHERE parentesco IN ('conjuge','companheiro');
CREATE INDEX wealth_membros_familia_idx ON public.wealth_membros (familia_id, ordem);
CREATE TABLE public.wealth_bens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  familia_id uuid NOT NULL REFERENCES public.wealth_familias(id) ON DELETE CASCADE,
  descricao text,
  classe text NOT NULL DEFAULT 'imovel' CHECK (classe IN ('imovel','participacao','fin_on','fin_off','vgbl','pgbl','seguro','veiculo','outro')),
  titularidade text NOT NULL DEFAULT 'titular' CHECK (titularidade IN ('titular','conjuge','holding','offshore')),
  comunicacao text CHECK (comunicacao IN ('comum','particular')),
  valor numeric(15,2) CHECK (valor >= 0),
  data_base date,
  uf text CHECK (uf ~ '^[A-Z]{2}$'),
  pendencia text,
  acordo_socios boolean,
  beneficiarios text,
  ordem integer NOT NULL DEFAULT 0,
  CHECK (classe = 'imovel' OR (uf IS NULL AND pendencia IS NULL)),
  CHECK (classe = 'participacao' OR acordo_socios IS NULL),
  CHECK (classe IN ('vgbl','pgbl','seguro') OR beneficiarios IS NULL),
  CHECK (classe NOT IN ('vgbl','pgbl','seguro') OR comunicacao IS NULL)
);
CREATE INDEX wealth_bens_familia_idx ON public.wealth_bens (familia_id, ordem);
CREATE TABLE public.wealth_dividas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  familia_id uuid NOT NULL REFERENCES public.wealth_familias(id) ON DELETE CASCADE,
  descricao text, credor text, valor numeric(15,2) CHECK (valor >= 0)
);
CREATE INDEX wealth_dividas_familia_idx ON public.wealth_dividas (familia_id);
CREATE TABLE public.wealth_estruturas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  familia_id uuid NOT NULL REFERENCES public.wealth_familias(id) ON DELETE CASCADE,
  tipo text NOT NULL DEFAULT 'holding' CHECK (tipo IN ('holding','offshore','trust','outra')),
  nome text, jurisdicao text, descricao text
);
CREATE INDEX wealth_estruturas_familia_idx ON public.wealth_estruturas (familia_id);
CREATE TABLE public.wealth_plano (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  familia_id uuid NOT NULL REFERENCES public.wealth_familias(id) ON DELETE CASCADE,
  etapa text NOT NULL CHECK (length(btrim(etapa)) > 0),
  responsavel text, prazo date,
  status text NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta','andamento','feito','descartada')),
  juridico boolean NOT NULL DEFAULT false, complexo boolean NOT NULL DEFAULT false,
  origem text,
  tarefa_id uuid REFERENCES public.tarefas(id) ON DELETE SET NULL,
  ordem integer NOT NULL DEFAULT 0
);
CREATE INDEX wealth_plano_familia_idx ON public.wealth_plano (familia_id, ordem);
CREATE INDEX wealth_plano_tarefa_idx ON public.wealth_plano (tarefa_id);
CREATE TABLE public.wealth_eventos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  familia_id uuid NOT NULL REFERENCES public.wealth_familias(id) ON DELETE CASCADE,
  data date, texto text
);
CREATE INDEX wealth_eventos_familia_idx ON public.wealth_eventos (familia_id, data);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['wealth_familias','wealth_membros','wealth_bens','wealth_dividas','wealth_estruturas','wealth_plano','wealth_eventos'] LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY "Autorizados gerenciam %s" ON public.%I FOR ALL TO authenticated USING ((SELECT public.usuario_autorizado())) WITH CHECK ((SELECT public.usuario_autorizado()))', t, t);
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.carimbar_wealth_familia()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.titular_nascimento IS NOT NULL AND NEW.titular_nascimento >= (now() AT TIME ZONE 'America/Sao_Paulo')::date THEN
    RAISE EXCEPTION 'nascimento_futuro';
  END IF;
  IF TG_OP = 'UPDATE' THEN NEW.criado_em := OLD.criado_em; END IF;
  NEW.atualizado_em := now();
  NEW.atualizado_por := auth.uid();
  RETURN NEW;
END $$;
CREATE TRIGGER wealth_familias_carimbar BEFORE INSERT OR UPDATE ON public.wealth_familias FOR EACH ROW EXECUTE FUNCTION public.carimbar_wealth_familia();

CREATE OR REPLACE FUNCTION public.validar_wealth_membro()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.nascimento IS NOT NULL AND NEW.nascimento >= (now() AT TIME ZONE 'America/Sao_Paulo')::date THEN
    RAISE EXCEPTION 'nascimento_futuro';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER wealth_membros_validar BEFORE INSERT OR UPDATE ON public.wealth_membros FOR EACH ROW EXECUTE FUNCTION public.validar_wealth_membro();

ALTER TABLE public.tarefas DROP CONSTRAINT IF EXISTS tarefas_origem_tipo_check;
ALTER TABLE public.tarefas ADD CONSTRAINT tarefas_origem_tipo_check CHECK (origem_tipo IN ('manual','contrato','procuracao','agenda','processo','familia'));