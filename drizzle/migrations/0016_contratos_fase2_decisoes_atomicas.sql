CREATE FUNCTION public.decidir_leitura_ia_contrato(p_leitura_id uuid,p_aprovar boolean,p_campos text[]) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE l public.leituras_ia_contratos; c public.contratos; v jsonb; a jsonb; s text; i integer:=0;
BEGIN
 IF NOT public.usuario_autorizado() THEN RAISE EXCEPTION 'Acesso nao autorizado'; END IF;
 SELECT * INTO l FROM public.leituras_ia_contratos WHERE id=p_leitura_id FOR UPDATE;
 IF l.id IS NULL OR l.status<>'pendente_revisao' OR l.processamento<>'concluido' THEN RAISE EXCEPTION 'Revisao indisponivel'; END IF;
 IF NOT p_aprovar THEN UPDATE public.leituras_ia_contratos SET status='rejeitada',decidido_em=now(),decidido_por=auth.uid() WHERE id=l.id; RETURN; END IF;
 IF cardinality(p_campos)=0 OR NOT p_campos <@ ARRAY['razao_social','cnpj_contraparte','objeto','resumo','inicio','vencimento_tipo','vencimento','renovacao','renovacao_meses','aviso','aviso_dias','reajuste','multa','exclusividade','empresas','aditivos','arquivos']::text[] THEN RAISE EXCEPTION 'Selecao invalida'; END IF;
 SELECT * INTO c FROM public.contratos WHERE id=l.contrato_id FOR UPDATE;
 IF c.atualizado_em IS DISTINCT FROM l.contrato_atualizado_em THEN RAISE EXCEPTION 'Contrato alterado apos a leitura'; END IF;
 v:=l.resultado->'campos';
 UPDATE public.contratos SET
 razao_social=CASE WHEN 'razao_social'=ANY(p_campos) THEN v->>'razao_social' ELSE razao_social END,
 cnpj_contraparte=CASE WHEN 'cnpj_contraparte'=ANY(p_campos) THEN v->>'cnpj_contraparte' ELSE cnpj_contraparte END,
 objeto=CASE WHEN 'objeto'=ANY(p_campos) THEN v->>'objeto' ELSE objeto END,
 resumo=CASE WHEN 'resumo'=ANY(p_campos) THEN v->>'resumo' ELSE resumo END,
 inicio=CASE WHEN 'inicio'=ANY(p_campos) THEN (v->>'inicio')::date ELSE inicio END,
 vencimento_tipo=CASE WHEN 'vencimento_tipo'=ANY(p_campos) THEN v->>'vencimento_tipo' ELSE vencimento_tipo END,
 vencimento=CASE WHEN 'vencimento'=ANY(p_campos) THEN (v->>'vencimento')::date ELSE vencimento END,
 renovacao=CASE WHEN 'renovacao'=ANY(p_campos) THEN v->>'renovacao' ELSE renovacao END,
 renovacao_meses=CASE WHEN 'renovacao_meses'=ANY(p_campos) THEN (v->>'renovacao_meses')::integer ELSE renovacao_meses END,
 aviso=CASE WHEN 'aviso'=ANY(p_campos) THEN v->>'aviso' ELSE aviso END,
 aviso_dias=CASE WHEN 'aviso_dias'=ANY(p_campos) THEN (v->>'aviso_dias')::integer ELSE aviso_dias END,
 reajuste=CASE WHEN 'reajuste'=ANY(p_campos) THEN v->>'reajuste' ELSE reajuste END,
 multa=CASE WHEN 'multa'=ANY(p_campos) THEN v->>'multa' ELSE multa END,
 exclusividade=CASE WHEN 'exclusividade'=ANY(p_campos) THEN v->>'exclusividade' ELSE exclusividade END,
 fonte_dados='Lido no documento',analisado_ia_em=now() WHERE id=c.id;
 IF 'empresas'=ANY(p_campos) THEN
  IF jsonb_array_length(l.resultado->'empresas')=0 THEN RAISE EXCEPTION 'Empresas nao encontradas'; END IF;
  FOR s IN SELECT jsonb_array_elements_text(l.resultado->'empresas') LOOP
   IF NOT EXISTS(SELECT 1 FROM public.sociedades WHERE sigla=s AND externa=false) THEN RAISE EXCEPTION 'Empresa nao encontrada'; END IF;
  END LOOP;
  DELETE FROM public.contratos_empresas WHERE contrato_id=c.id;
  INSERT INTO public.contratos_empresas(contrato_id,sociedade_id) SELECT c.id,id FROM public.sociedades WHERE sigla IN(SELECT jsonb_array_elements_text(l.resultado->'empresas')) AND externa=false;
  UPDATE public.contratos SET empresas_confirmadas=true WHERE id=c.id;
 END IF;
 IF 'aditivos'=ANY(p_campos) THEN
  DELETE FROM public.contratos_aditivos WHERE contrato_id=c.id AND lower(trim(fonte))='nome do arquivo';
  SELECT coalesce(max(ordem),0) INTO i FROM public.contratos_aditivos WHERE contrato_id=c.id;
  FOR a IN SELECT * FROM jsonb_array_elements(l.resultado->'aditivos') LOOP
   IF NOT EXISTS(SELECT 1 FROM public.contratos_arquivos WHERE id=(a->>'arquivo_id')::uuid AND contrato_id=c.id) THEN RAISE EXCEPTION 'Arquivo invalido'; END IF;
   i:=i+1;
   INSERT INTO public.contratos_aditivos(contrato_id,ordem,data_texto,quatro_palavras,titulo,arquivo_uri,fonte) SELECT c.id,i,a->>'data',a->>'quatro_palavras',a->>'titulo',uri,'IA' FROM public.contratos_arquivos WHERE id=(a->>'arquivo_id')::uuid;
  END LOOP;
 END IF;
 IF 'arquivos'=ANY(p_campos) THEN
  FOR a IN SELECT * FROM jsonb_array_elements(l.resultado->'arquivos') LOOP
   UPDATE public.contratos_arquivos SET tipo=a->>'tipo' WHERE id=(a->>'id')::uuid AND contrato_id=c.id;
   IF NOT FOUND THEN RAISE EXCEPTION 'Arquivo invalido'; END IF;
  END LOOP;
  IF l.resultado->>'arquivo_principal' IS NOT NULL THEN UPDATE public.contratos_arquivos SET ordem=0 WHERE id=(l.resultado->>'arquivo_principal')::uuid AND contrato_id=c.id; IF NOT FOUND THEN RAISE EXCEPTION 'Arquivo invalido'; END IF; END IF;
 END IF;
 UPDATE public.leituras_ia_contratos SET status='aprovada',decidido_em=now(),decidido_por=auth.uid() WHERE id=l.id;
END $$;
REVOKE ALL ON FUNCTION public.decidir_leitura_ia_contrato(uuid,boolean,text[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.decidir_leitura_ia_contrato(uuid,boolean,text[]) TO authenticated,service_role;
CREATE FUNCTION public.cadastrar_contraparte_rede(p_nome text,p_categoria text,p_tipo text,p_subcategoria text,p_uri text,p_web text,p_empresa text) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE cid uuid;
BEGIN
 IF NOT public.usuario_autorizado() THEN RAISE EXCEPTION 'Acesso nao autorizado'; END IF;
 IF p_uri NOT LIKE 'file:///b!%/%' OR length(trim(p_nome))=0 THEN RAISE EXCEPTION 'Pasta invalida'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_uri,0));
 IF EXISTS(SELECT 1 FROM public.contratos WHERE pasta_uri=p_uri) THEN RAISE EXCEPTION 'Pasta ja cadastrada'; END IF;
 INSERT INTO public.contratos(codigo,contraparte,categoria,tipo,subcategoria,pasta_uri,pasta_web,origem,novo_rede,empresas_confirmadas,revisar_motivo,dado_pessoal) VALUES ('rede-'||gen_random_uuid()::text,p_nome,p_categoria,p_tipo,p_subcategoria,p_uri,p_web,'Rede (SharePoint) — sincronização',true,false,'Nova contraparte da rede: revisar cadastro',p_categoria='mfo') RETURNING id INTO cid;
 IF p_empresa IS NOT NULL THEN
  INSERT INTO public.contratos_empresas(contrato_id,sociedade_id) SELECT cid,id FROM public.sociedades WHERE sigla=p_empresa AND externa=false;
 END IF;
 RETURN cid;
END $$;
REVOKE ALL ON FUNCTION public.cadastrar_contraparte_rede(text,text,text,text,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.cadastrar_contraparte_rede(text,text,text,text,text,text,text) TO authenticated,service_role;