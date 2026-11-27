CREATE OR REPLACE FUNCTION public.proteger_novas_tabelas()
 RETURNS event_trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE cmd record;
BEGIN
  FOR cmd IN SELECT * FROM pg_event_trigger_ddl_commands() LOOP
    IF cmd.schema_name = 'public' AND cmd.object_type = 'table' AND NOT cmd.in_extension THEN
      EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', cmd.objid::regclass);
      IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policy WHERE polrelid = cmd.objid AND polname = 'exige_usuario_autorizado') THEN
        EXECUTE format('CREATE POLICY exige_usuario_autorizado ON %s AS RESTRICTIVE FOR ALL TO public USING ((SELECT public.usuario_autorizado())) WITH CHECK ((SELECT public.usuario_autorizado()))', cmd.objid::regclass);
      END IF;
    END IF;
  END LOOP;
END;
$function$;

CREATE TABLE public.sociedades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sigla text NOT NULL UNIQUE,
  nome text NOT NULL,
  nome_fantasia text, tipo_societario text, cnpj text, nire text, capital_social text,
  administracao text, objeto_social text, sede text, data_inicio date, prazo text,
  ato_vigente integer, ordem integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.atos_societarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sociedade_id uuid NOT NULL REFERENCES public.sociedades(id) ON DELETE CASCADE,
  numero integer NOT NULL,
  titulo text NOT NULL,
  data_registro date, data_efeitos date, atos text, resumo text, arquivo_nome text, arquivo_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (sociedade_id, numero)
);
CREATE TABLE public.socios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sociedade_id uuid NOT NULL REFERENCES public.sociedades(id) ON DELETE CASCADE,
  nome text NOT NULL, quotas text, percentual numeric,
  sociedade_socia_id uuid REFERENCES public.sociedades(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX socios_sociedade_idx ON public.socios(sociedade_id);
CREATE INDEX socios_socia_idx ON public.socios(sociedade_socia_id);
CREATE TABLE public.alertas_societarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sociedade_id uuid NOT NULL REFERENCES public.sociedades(id) ON DELETE CASCADE,
  texto text NOT NULL, resolvido boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX alertas_sociedade_idx ON public.alertas_societarios(sociedade_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.sociedades, public.atos_societarios, public.socios, public.alertas_societarios TO authenticated;
GRANT ALL ON public.sociedades, public.atos_societarios, public.socios, public.alertas_societarios TO service_role;

ALTER TABLE public.sociedades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.atos_societarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.socios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alertas_societarios ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Autorizados gerenciam sociedades" ON public.sociedades FOR ALL TO authenticated
  USING ((SELECT public.usuario_autorizado())) WITH CHECK ((SELECT public.usuario_autorizado()));
CREATE POLICY "Autorizados gerenciam atos" ON public.atos_societarios FOR ALL TO authenticated
  USING ((SELECT public.usuario_autorizado())) WITH CHECK ((SELECT public.usuario_autorizado()));
CREATE POLICY "Autorizados gerenciam socios" ON public.socios FOR ALL TO authenticated
  USING ((SELECT public.usuario_autorizado())) WITH CHECK ((SELECT public.usuario_autorizado()));
CREATE POLICY "Autorizados gerenciam alertas" ON public.alertas_societarios FOR ALL TO authenticated
  USING ((SELECT public.usuario_autorizado())) WITH CHECK ((SELECT public.usuario_autorizado()));