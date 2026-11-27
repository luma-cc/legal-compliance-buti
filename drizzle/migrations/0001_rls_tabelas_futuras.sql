ALTER POLICY "Consultar propria autorizacao" ON public.usuarios_autorizados
USING ((SELECT public.usuario_autorizado()) AND email = lower((SELECT auth.jwt())->>'email'));

CREATE FUNCTION public.proteger_novas_tabelas()
RETURNS event_trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE cmd record;
BEGIN
  FOR cmd IN SELECT * FROM pg_event_trigger_ddl_commands() LOOP
    IF cmd.schema_name = 'public' AND cmd.object_type = 'table' AND NOT cmd.in_extension THEN
      EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', cmd.objid::regclass);
      EXECUTE format('CREATE POLICY exige_usuario_autorizado ON %s AS RESTRICTIVE FOR ALL TO public USING ((SELECT public.usuario_autorizado())) WITH CHECK ((SELECT public.usuario_autorizado()))', cmd.objid::regclass);
    END IF;
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.proteger_novas_tabelas() FROM PUBLIC, anon, authenticated;
CREATE EVENT TRIGGER proteger_tabelas_do_app ON ddl_command_end
WHEN TAG IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
EXECUTE FUNCTION public.proteger_novas_tabelas();