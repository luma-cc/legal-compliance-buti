CREATE UNIQUE INDEX contratos_arquivos_uri_unica ON public.contratos_arquivos(contrato_id,uri) WHERE uri IS NOT NULL;
CREATE FUNCTION public.sincronizar_arquivos_contrato(p_contrato uuid,p_arquivos jsonb,p_sumidos uuid[]) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE a jsonb;
BEGIN
 IF NOT public.usuario_autorizado() THEN RAISE EXCEPTION 'Acesso nao autorizado'; END IF;
 PERFORM 1 FROM public.contratos WHERE id=p_contrato FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Contrato indisponivel'; END IF;
 FOR a IN SELECT * FROM jsonb_array_elements(p_arquivos) LOOP
  IF a->>'id' IS NOT NULL THEN
   UPDATE public.contratos_arquivos SET nome=a->>'nome',uri=a->>'uri',web=a->>'web',status_rede='presente',modificado_rede_em=(a->>'modificado_em')::timestamptz WHERE id=(a->>'id')::uuid AND contrato_id=p_contrato;
   IF NOT FOUND THEN RAISE EXCEPTION 'Arquivo mudou; verificar novamente'; END IF;
  ELSE
   INSERT INTO public.contratos_arquivos(contrato_id,nome,tipo,uri,web,status_rede,modificado_rede_em) VALUES(p_contrato,a->>'nome',a->>'tipo',a->>'uri',a->>'web','presente',(a->>'modificado_em')::timestamptz) ON CONFLICT(contrato_id,uri) WHERE uri IS NOT NULL DO UPDATE SET nome=EXCLUDED.nome,web=EXCLUDED.web,status_rede='presente',modificado_rede_em=EXCLUDED.modificado_rede_em;
  END IF;
 END LOOP;
 UPDATE public.contratos_arquivos SET status_rede='removido' WHERE contrato_id=p_contrato AND id=ANY(p_sumidos);
END $$;
REVOKE ALL ON FUNCTION public.sincronizar_arquivos_contrato(uuid,jsonb,uuid[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.sincronizar_arquivos_contrato(uuid,jsonb,uuid[]) TO authenticated,service_role;