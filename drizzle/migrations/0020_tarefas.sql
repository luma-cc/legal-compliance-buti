CREATE TABLE public.tarefas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  titulo text NOT NULL CHECK (length(btrim(titulo)) > 0),
  descricao text,
  responsavel_email text,
  prazo date,
  prioridade text NOT NULL DEFAULT 'media' CHECK (prioridade IN ('alta','media','baixa')),
  status text NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta','em_andamento','concluida','cancelada')),
  origem_tipo text NOT NULL DEFAULT 'manual' CHECK (origem_tipo IN ('manual','contrato','procuracao','agenda','processo')),
  origem_id uuid,
  origem_chave text,
  concluida_em timestamptz,
  criado_em timestamptz NOT NULL DEFAULT now(),
  criado_por uuid DEFAULT auth.uid(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tarefas_origem_chave_idx ON public.tarefas (origem_chave) WHERE origem_chave IS NOT NULL;
CREATE INDEX tarefas_status_prazo_idx ON public.tarefas (status, prazo);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.tarefas TO authenticated;
GRANT ALL ON public.tarefas TO service_role;
ALTER TABLE public.tarefas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Autorizados gerenciam tarefas" ON public.tarefas FOR ALL TO authenticated
  USING ((SELECT public.usuario_autorizado())) WITH CHECK ((SELECT public.usuario_autorizado()));

CREATE OR REPLACE FUNCTION public.responsavel_autorizado(p_email text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.usuarios_autorizados WHERE email = lower(p_email))
$$;
REVOKE EXECUTE ON FUNCTION public.responsavel_autorizado(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.responsavel_autorizado(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.carimbar_tarefa()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.responsavel_email IS NOT NULL THEN
    NEW.responsavel_email := lower(btrim(NEW.responsavel_email));
    IF NOT public.responsavel_autorizado(NEW.responsavel_email) THEN
      RAISE EXCEPTION 'responsavel_nao_autorizado';
    END IF;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.criado_por := auth.uid();
    NEW.criado_em := now();
  ELSE
    NEW.criado_por := OLD.criado_por;
    NEW.criado_em := OLD.criado_em;
  END IF;
  NEW.atualizado_em := now();
  IF NEW.status = 'concluida' THEN
    IF TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'concluida' THEN NEW.concluida_em := now();
    ELSE NEW.concluida_em := OLD.concluida_em; END IF;
  ELSE
    NEW.concluida_em := NULL;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER tarefas_carimbar BEFORE INSERT OR UPDATE ON public.tarefas FOR EACH ROW EXECUTE FUNCTION public.carimbar_tarefa();

CREATE OR REPLACE FUNCTION public.listar_responsaveis()
RETURNS TABLE (email text, nome text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT u.email, u.nome FROM public.usuarios_autorizados u WHERE public.usuario_autorizado() ORDER BY u.nome
$$;
REVOKE EXECUTE ON FUNCTION public.listar_responsaveis() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.listar_responsaveis() TO authenticated, service_role;