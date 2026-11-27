CREATE TABLE public.usuarios_autorizados (
  email text PRIMARY KEY CHECK (email = lower(btrim(email)) AND position('@' in email) > 1),
  nome text NOT NULL,
  perfil text NOT NULL DEFAULT 'usuario'
);
GRANT SELECT ON public.usuarios_autorizados TO authenticated;
GRANT ALL ON public.usuarios_autorizados TO service_role;
ALTER TABLE public.usuarios_autorizados ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.usuario_autorizado()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.usuarios_autorizados a
    JOIN auth.users u ON lower(btrim(u.email)) = a.email
    WHERE u.id = (SELECT auth.uid()) AND u.email_confirmed_at IS NOT NULL
  );
$$;
REVOKE ALL ON FUNCTION public.usuario_autorizado() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.usuario_autorizado() TO authenticated, service_role;

CREATE POLICY "Consultar propria autorizacao" ON public.usuarios_autorizados
FOR SELECT TO authenticated
USING ((SELECT public.usuario_autorizado()) AND email = lower((SELECT auth.jwt()->>'email')));

COMMENT ON COLUMN public.usuarios_autorizados.perfil IS 'Informativo somente; nao concede privilegios ou papeis administrativos.';
COMMENT ON TABLE public.usuarios_autorizados IS 'Lista controlada pelo gestor no Lovable Cloud; sem escrita pelo aplicativo.';

INSERT INTO public.usuarios_autorizados (email, nome, perfil) VALUES
('luanamarques@butiainvestimentos.com.br', 'Luana Marques', 'usuario'),
('mariliacervio@butiainvestimentos.com.br', 'Marília Cervio', 'usuario');