ALTER TABLE public.sharepoint_arquivos ADD COLUMN sociedade_sugerida text;
CREATE FUNCTION public.vincular_arquivo_societario(p_ato_id uuid, p_arquivo_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  v_ato public.atos_societarios%ROWTYPE;
  v_arquivo public.sharepoint_arquivos%ROWTYPE;
  v_pasta text;
BEGIN
  IF NOT public.usuario_autorizado() THEN RAISE EXCEPTION 'Acesso não autorizado.'; END IF;
  SELECT * INTO v_ato FROM public.atos_societarios WHERE id = p_ato_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ato não encontrado.'; END IF;
  SELECT * INTO v_arquivo FROM public.sharepoint_arquivos WHERE id = p_arquivo_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Arquivo não encontrado.'; END IF;
  IF v_ato.sociedade_id <> v_arquivo.sociedade_id THEN RAISE EXCEPTION 'O arquivo deve ser da mesma sociedade do ato.'; END IF;
  IF v_arquivo.status <> 'novo' THEN RAISE EXCEPTION 'Escolha um arquivo novo.'; END IF;
  IF v_arquivo.visto_em IS NULL OR v_arquivo.visto_em < (SELECT max(visto_em) FROM public.sharepoint_arquivos WHERE sociedade_id = v_ato.sociedade_id) THEN RAISE EXCEPTION 'Arquivo não encontrado na última verificação.'; END IF;
  SELECT pasta_uri INTO v_pasta FROM public.sociedades WHERE id = v_ato.sociedade_id AND externa = false;
  IF v_pasta IS NULL OR trim(v_pasta) !~ '^file:///b![^/]+/[^/]+/?$' THEN RAISE EXCEPTION 'Pasta da sociedade inválida.'; END IF;
  UPDATE public.atos_societarios SET arquivo_nome = v_arquivo.nome, arquivo_url = v_arquivo.web_url,
    arquivo_uri = 'file:///' || split_part(trim(v_pasta), '/', 4) || '/' || v_arquivo.item_id
    WHERE id = p_ato_id;
  UPDATE public.sharepoint_arquivos SET status = 'cadastrado', motivo = NULL, status_manual = false, possivel_versao_de = NULL WHERE id = p_arquivo_id;
END;
$$;
REVOKE ALL ON FUNCTION public.vincular_arquivo_societario(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.vincular_arquivo_societario(uuid, uuid) TO authenticated, service_role;