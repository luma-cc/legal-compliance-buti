REVOKE ALL ON TABLE public.usuarios_autorizados FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.usuarios_autorizados TO authenticated;
GRANT ALL ON TABLE public.usuarios_autorizados TO service_role;