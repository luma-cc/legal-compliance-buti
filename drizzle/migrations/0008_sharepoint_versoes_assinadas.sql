ALTER TABLE public.sharepoint_arquivos ADD COLUMN ato_id uuid REFERENCES public.atos_societarios(id) ON DELETE SET NULL, ADD COLUMN papel text;
ALTER TABLE public.sharepoint_arquivos DROP CONSTRAINT sharepoint_arquivos_status_check;
ALTER TABLE public.sharepoint_arquivos ADD CONSTRAINT sharepoint_arquivos_status_check CHECK (status IN ('novo','ignorado','cadastrado','complementar'));
ALTER TABLE public.sharepoint_arquivos ADD CONSTRAINT sharepoint_arquivos_papel_check CHECK (papel IS NULL OR papel = 'assinada');
CREATE UNIQUE INDEX sharepoint_uma_assinada_por_ato ON public.sharepoint_arquivos(ato_id) WHERE papel = 'assinada';
CREATE FUNCTION public.validar_versao_assinada() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
 IF TG_OP = 'UPDATE' AND OLD.ato_id IS NOT NULL AND NEW.ato_id IS NULL THEN
  NEW.papel := NULL; NEW.status := 'novo'; NEW.status_manual := true; NEW.motivo := NULL;
 END IF;
 IF NEW.status = 'complementar' THEN
  IF NEW.papel IS DISTINCT FROM 'assinada' OR NEW.ato_id IS NULL THEN RAISE EXCEPTION 'Versão assinada precisa de um ato'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.atos_societarios WHERE id = NEW.ato_id AND sociedade_id = NEW.sociedade_id) THEN RAISE EXCEPTION 'O ato deve ser da mesma sociedade'; END IF;
 ELSIF NEW.ato_id IS NOT NULL OR NEW.papel IS NOT NULL THEN RAISE EXCEPTION 'Vínculo assinado exige situação complementar'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validar_versao_assinada BEFORE INSERT OR UPDATE ON public.sharepoint_arquivos FOR EACH ROW EXECUTE FUNCTION public.validar_versao_assinada();
CREATE FUNCTION public.alterar_versao_assinada(p_arquivo_id uuid, p_ato_id uuid DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE arquivo public.sharepoint_arquivos; ato public.atos_societarios;
BEGIN
 IF NOT public.usuario_autorizado() THEN RAISE EXCEPTION 'Acesso não autorizado'; END IF;
 IF p_ato_id IS NOT NULL THEN
  SELECT * INTO ato FROM public.atos_societarios WHERE id = p_ato_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ato não encontrado'; END IF;
 END IF;
 SELECT * INTO arquivo FROM public.sharepoint_arquivos WHERE id = p_arquivo_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Arquivo não encontrado'; END IF;
 IF p_ato_id IS NULL THEN
  IF arquivo.status <> 'complementar' THEN RAISE EXCEPTION 'Arquivo não é complementar'; END IF;
  UPDATE public.sharepoint_arquivos SET ato_id=NULL, papel=NULL, status='novo', motivo=NULL, status_manual=true WHERE id=p_arquivo_id;
 ELSE
  IF arquivo.status <> 'novo' THEN RAISE EXCEPTION 'Somente arquivo novo pode ser vinculado'; END IF;
  IF arquivo.sociedade_id <> ato.sociedade_id THEN RAISE EXCEPTION 'O ato deve ser da mesma sociedade'; END IF;
  IF EXISTS (SELECT 1 FROM public.sharepoint_arquivos WHERE ato_id=p_ato_id AND papel='assinada') THEN RAISE EXCEPTION 'o ato já tem versão assinada'; END IF;
  UPDATE public.sharepoint_arquivos SET ato_id=p_ato_id, papel='assinada', status='complementar', motivo=NULL, status_manual=true, possivel_versao_de=NULL WHERE id=p_arquivo_id;
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.alterar_versao_assinada(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.alterar_versao_assinada(uuid,uuid) TO authenticated, service_role;