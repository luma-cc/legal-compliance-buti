ALTER TABLE public.contratos_arquivos DROP CONSTRAINT IF EXISTS contratos_arquivos_tipo_check;
ALTER TABLE public.contratos_arquivos ADD CONSTRAINT contratos_arquivos_tipo_check CHECK (tipo IN ('contrato','aditivo','reajuste','distrato','anexo','minuta','renovacao','outro'));
ALTER TABLE public.contratos_arquivos ADD COLUMN tipo_anterior text, ADD COLUMN reclassificado_em timestamptz;

CREATE OR REPLACE FUNCTION public.reclassificar_arquivos_contratos(p_mudancas jsonb)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE m jsonb; n integer := 0;
BEGIN
  FOR m IN SELECT * FROM jsonb_array_elements(p_mudancas) LOOP
    IF (m->>'tipo') NOT IN ('contrato','aditivo','reajuste','distrato','anexo','minuta','renovacao','outro') THEN RAISE EXCEPTION 'Tipo invalido'; END IF;
    UPDATE public.contratos_arquivos
       SET tipo_anterior = CASE WHEN reclassificado_em IS NULL THEN tipo ELSE tipo_anterior END,
           reclassificado_em = now(), tipo = m->>'tipo'
     WHERE id = (m->>'id')::uuid AND tipo IS DISTINCT FROM m->>'tipo';
    IF FOUND THEN n := n + 1; END IF;
  END LOOP;
  RETURN n;
END $$;

CREATE OR REPLACE FUNCTION public.desfazer_reclassificacao_contratos()
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  UPDATE public.contratos_arquivos SET tipo = tipo_anterior, tipo_anterior = NULL, reclassificado_em = NULL WHERE reclassificado_em IS NOT NULL;
  GET DIAGNOSTICS n = ROW_COUNT; RETURN n;
END $$;

REVOKE EXECUTE ON FUNCTION public.reclassificar_arquivos_contratos(jsonb), public.desfazer_reclassificacao_contratos() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.reclassificar_arquivos_contratos(jsonb), public.desfazer_reclassificacao_contratos() TO authenticated, service_role;