ALTER TABLE public.sociedades ADD COLUMN IF NOT EXISTS subpastas_atos text;
COMMENT ON COLUMN public.sociedades.subpastas_atos IS 'Subpastas (separadas por ;) que também contêm atos';
CREATE TABLE IF NOT EXISTS public.sharepoint_arquivos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sociedade_id uuid NOT NULL REFERENCES public.sociedades(id) ON DELETE CASCADE,
  item_id text NOT NULL,
  nome text,
  subpasta text,
  web_url text,
  modificado_em timestamptz,
  status text NOT NULL DEFAULT 'novo' CHECK (status IN ('novo','ignorado','cadastrado')),
  motivo text,
  numero_detectado integer,
  etiquetas text,
  possivel_versao_de integer,
  status_manual boolean NOT NULL DEFAULT false,
  visto_em timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (sociedade_id, item_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sharepoint_arquivos TO authenticated;
GRANT ALL ON public.sharepoint_arquivos TO service_role;
ALTER TABLE public.sharepoint_arquivos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Autorizados gerenciam arquivos do SharePoint" ON public.sharepoint_arquivos
  FOR ALL TO authenticated
  USING ((SELECT public.usuario_autorizado())) WITH CHECK ((SELECT public.usuario_autorizado()));