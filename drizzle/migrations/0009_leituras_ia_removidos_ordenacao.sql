ALTER TABLE public.sharepoint_arquivos DROP CONSTRAINT sharepoint_arquivos_status_check;
ALTER TABLE public.sharepoint_arquivos ADD CONSTRAINT sharepoint_arquivos_status_check
  CHECK (status = ANY (ARRAY['novo','ignorado','cadastrado','complementar','removido']));

ALTER TABLE public.sociedades ADD COLUMN ordenacao_atos text NOT NULL DEFAULT 'numero';
UPDATE public.sociedades SET ordenacao_atos = 'data' WHERE sigla = 'BPSA';
ALTER TABLE public.sociedades ADD CONSTRAINT sociedades_ordenacao_atos_check CHECK (ordenacao_atos IN ('numero','data'));

CREATE TABLE public.leituras_ia (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  arquivo_id uuid NOT NULL REFERENCES public.sharepoint_arquivos(id) ON DELETE CASCADE,
  modelo text NOT NULL,
  resultado jsonb NOT NULL,
  status text NOT NULL DEFAULT 'pendente_revisao' CHECK (status IN ('pendente_revisao','aprovada','rejeitada')),
  created_at timestamptz NOT NULL DEFAULT now(),
  revisado_em timestamptz
);
CREATE INDEX leituras_ia_arquivo_idx ON public.leituras_ia(arquivo_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.leituras_ia TO authenticated;
GRANT ALL ON public.leituras_ia TO service_role;
ALTER TABLE public.leituras_ia ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Autorizados gerenciam leituras de IA" ON public.leituras_ia FOR ALL TO authenticated
  USING ((SELECT public.usuario_autorizado())) WITH CHECK ((SELECT public.usuario_autorizado()));

CREATE OR REPLACE FUNCTION public.decidir_leitura_ia(p_leitura_id uuid, p_acao text, p_dados jsonb DEFAULT '{}'::jsonb)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  v_leitura public.leituras_ia%ROWTYPE;
  v_arq public.sharepoint_arquivos%ROWTYPE;
  v_soc public.sociedades%ROWTYPE;
  v_numero integer;
  v_drive text;
  v_n integer;
BEGIN
  IF NOT public.usuario_autorizado() THEN RAISE EXCEPTION 'Usuário não autorizado.'; END IF;
  SELECT * INTO v_leitura FROM public.leituras_ia WHERE id = p_leitura_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Leitura não encontrada.'; END IF;
  IF v_leitura.status <> 'pendente_revisao' THEN RAISE EXCEPTION 'Esta leitura já foi revisada.'; END IF;

  IF p_acao = 'descartar' THEN
    UPDATE public.leituras_ia SET status = 'rejeitada', revisado_em = now() WHERE id = p_leitura_id;
    RETURN NULL;
  END IF;

  SELECT * INTO v_arq FROM public.sharepoint_arquivos WHERE id = v_leitura.arquivo_id FOR UPDATE;
  IF v_arq.status <> 'novo' THEN RAISE EXCEPTION 'O arquivo não está mais como novo.'; END IF;

  IF p_acao = 'copia' THEN
    v_n := (p_dados->>'numero')::integer;
    IF NOT EXISTS (SELECT 1 FROM public.atos_societarios WHERE sociedade_id = v_arq.sociedade_id AND numero = v_n) THEN
      RAISE EXCEPTION 'O ato % não está cadastrado nesta sociedade.', v_n;
    END IF;
    UPDATE public.sharepoint_arquivos SET status = 'ignorado', motivo = 'cópia do ato ' || v_n, status_manual = true WHERE id = v_arq.id;
  ELSIF p_acao = 'nao_e_ato' THEN
    UPDATE public.sharepoint_arquivos SET status = 'ignorado',
      motivo = COALESCE(NULLIF(trim(p_dados->>'motivo'), ''), 'não é ato'), status_manual = true WHERE id = v_arq.id;
  ELSIF p_acao = 'cadastrar' THEN
    SELECT * INTO v_soc FROM public.sociedades WHERE id = v_arq.sociedade_id;
    v_numero := COALESCE(v_arq.numero_detectado,
      (SELECT COALESCE(max(numero), -1) + 1 FROM public.atos_societarios WHERE sociedade_id = v_arq.sociedade_id));
    IF EXISTS (SELECT 1 FROM public.atos_societarios WHERE sociedade_id = v_arq.sociedade_id AND numero = v_numero) THEN
      RAISE EXCEPTION 'Já existe o ato % nesta sociedade.', v_numero;
    END IF;
    IF NULLIF(trim(p_dados->>'titulo'), '') IS NULL THEN RAISE EXCEPTION 'Informe o título do ato.'; END IF;
    v_drive := substring(v_soc.pasta_uri from '^file:///(b![^/]+)/');
    INSERT INTO public.atos_societarios (sociedade_id, numero, titulo, data_registro, data_efeitos, atos, resumo,
      arquivo_nome, arquivo_url, arquivo_uri, fonte)
    VALUES (v_arq.sociedade_id, v_numero, trim(p_dados->>'titulo'),
      NULLIF(p_dados->>'data_registro', '')::date, NULLIF(p_dados->>'data_efeitos', '')::date,
      NULLIF(trim(p_dados->>'atos'), ''), NULLIF(trim(p_dados->>'resumo'), ''),
      v_arq.nome, v_arq.web_url,
      CASE WHEN v_drive IS NULL THEN NULL ELSE 'file:///' || v_drive || '/' || v_arq.item_id END,
      'leitura IA revisada');
    UPDATE public.sharepoint_arquivos SET status = 'cadastrado', motivo = NULL, status_manual = false WHERE id = v_arq.id;
    IF v_soc.ordenacao_atos = 'numero' THEN
      UPDATE public.sociedades SET ato_vigente = (SELECT max(numero) FROM public.atos_societarios
        WHERE sociedade_id = v_soc.id AND data_registro IS NOT NULL) WHERE id = v_soc.id
        AND EXISTS (SELECT 1 FROM public.atos_societarios WHERE sociedade_id = v_soc.id AND data_registro IS NOT NULL);
    END IF;
  ELSE
    RAISE EXCEPTION 'Ação inválida.';
  END IF;

  UPDATE public.leituras_ia SET status = 'aprovada', revisado_em = now() WHERE id = p_leitura_id;
  RETURN v_numero;
END $$;
REVOKE ALL ON FUNCTION public.decidir_leitura_ia(uuid, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.decidir_leitura_ia(uuid, text, jsonb) TO authenticated, service_role;