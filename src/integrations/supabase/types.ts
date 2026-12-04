export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      agenda_observacoes: {
        Row: {
          agenda_id: string
          data: string | null
          id: string
          texto: string | null
        }
        ComputedFields: never
        Insert: {
          agenda_id: string
          data?: string | null
          id?: string
          texto?: string | null
        }
        Update: {
          agenda_id?: string
          data?: string | null
          id?: string
          texto?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agenda_observacoes_agenda_id_fkey"
            columns: ["agenda_id"]
            isOneToOne: false
            referencedRelation: "agenda_societaria"
            referencedColumns: ["id"]
          },
        ]
      }
      agenda_societaria: {
        Row: {
          base: string | null
          codigo: string | null
          created_at: string
          data: string | null
          id: string
          recorrencia: string | null
          responsavel: string | null
          sociedade_id: string | null
          status: string | null
          titulo: string | null
        }
        ComputedFields: never
        Insert: {
          base?: string | null
          codigo?: string | null
          created_at?: string
          data?: string | null
          id?: string
          recorrencia?: string | null
          responsavel?: string | null
          sociedade_id?: string | null
          status?: string | null
          titulo?: string | null
        }
        Update: {
          base?: string | null
          codigo?: string | null
          created_at?: string
          data?: string | null
          id?: string
          recorrencia?: string | null
          responsavel?: string | null
          sociedade_id?: string | null
          status?: string | null
          titulo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agenda_societaria_sociedade_id_fkey"
            columns: ["sociedade_id"]
            isOneToOne: false
            referencedRelation: "sociedades"
            referencedColumns: ["id"]
          },
        ]
      }
      alertas_societarios: {
        Row: {
          created_at: string
          id: string
          resolvido: boolean
          sociedade_id: string
          texto: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          resolvido?: boolean
          sociedade_id: string
          texto: string
        }
        Update: {
          created_at?: string
          id?: string
          resolvido?: boolean
          sociedade_id?: string
          texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "alertas_societarios_sociedade_id_fkey"
            columns: ["sociedade_id"]
            isOneToOne: false
            referencedRelation: "sociedades"
            referencedColumns: ["id"]
          },
        ]
      }
      atos_societarios: {
        Row: {
          altera_participacao: boolean
          arquivo_nome: string | null
          arquivo_uri: string | null
          arquivo_url: string | null
          atos: string | null
          created_at: string
          data_efeitos: string | null
          data_registro: string | null
          fonte: string | null
          id: string
          numero: number
          resumo: string | null
          sociedade_id: string
          titulo: string
        }
        ComputedFields: never
        Insert: {
          altera_participacao?: boolean
          arquivo_nome?: string | null
          arquivo_uri?: string | null
          arquivo_url?: string | null
          atos?: string | null
          created_at?: string
          data_efeitos?: string | null
          data_registro?: string | null
          fonte?: string | null
          id?: string
          numero: number
          resumo?: string | null
          sociedade_id: string
          titulo: string
        }
        Update: {
          altera_participacao?: boolean
          arquivo_nome?: string | null
          arquivo_uri?: string | null
          arquivo_url?: string | null
          atos?: string | null
          created_at?: string
          data_efeitos?: string | null
          data_registro?: string | null
          fonte?: string | null
          id?: string
          numero?: number
          resumo?: string | null
          sociedade_id?: string
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "atos_societarios_sociedade_id_fkey"
            columns: ["sociedade_id"]
            isOneToOne: false
            referencedRelation: "sociedades"
            referencedColumns: ["id"]
          },
        ]
      }
      compliance_obrigacoes: {
        Row: {
          ativa: boolean
          codigo_legado: string | null
          created_at: string
          descricao: string | null
          frente: string
          id: string
          natureza: string
          norma_origem: string | null
          ordem: number
          orgaos: string[]
          periodicidade: string | null
          proximo_prazo: string | null
          regra_prazo: string | null
          responsavel_papel: string | null
          tipo: string
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativa?: boolean
          codigo_legado?: string | null
          created_at?: string
          descricao?: string | null
          frente: string
          id?: string
          natureza?: string
          norma_origem?: string | null
          ordem?: number
          orgaos?: string[]
          periodicidade?: string | null
          proximo_prazo?: string | null
          regra_prazo?: string | null
          responsavel_papel?: string | null
          tipo?: string
          titulo: string
          updated_at?: string
        }
        Update: {
          ativa?: boolean
          codigo_legado?: string | null
          created_at?: string
          descricao?: string | null
          frente?: string
          id?: string
          natureza?: string
          norma_origem?: string | null
          ordem?: number
          orgaos?: string[]
          periodicidade?: string | null
          proximo_prazo?: string | null
          regra_prazo?: string | null
          responsavel_papel?: string | null
          tipo?: string
          titulo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "compliance_obrigacoes_responsavel_papel_fkey"
            columns: ["responsavel_papel"]
            isOneToOne: false
            referencedRelation: "compliance_papeis"
            referencedColumns: ["papel"]
          },
        ]
      }
      compliance_obrigacoes_empresas: {
        Row: {
          created_at: string
          obrigacao_id: string
          sociedade_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          obrigacao_id: string
          sociedade_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          obrigacao_id?: string
          sociedade_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "compliance_obrigacoes_empresas_obrigacao_id_fkey"
            columns: ["obrigacao_id"]
            isOneToOne: false
            referencedRelation: "compliance_obrigacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compliance_obrigacoes_empresas_sociedade_id_fkey"
            columns: ["sociedade_id"]
            isOneToOne: false
            referencedRelation: "sociedades"
            referencedColumns: ["id"]
          },
        ]
      }
      compliance_ocorrencias: {
        Row: {
          codigo_legado: string | null
          created_at: string
          cumprido: boolean | null
          evidencia_url: string | null
          finalizada: boolean
          finalizada_em: string | null
          frente: string
          id: string
          motivo_evidencia: string | null
          norma: string | null
          obrigacao_id: string | null
          origem: string
          prazo: string | null
          responsavel_papel: string | null
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          codigo_legado?: string | null
          created_at?: string
          cumprido?: boolean | null
          evidencia_url?: string | null
          finalizada?: boolean
          finalizada_em?: string | null
          frente: string
          id?: string
          motivo_evidencia?: string | null
          norma?: string | null
          obrigacao_id?: string | null
          origem?: string
          prazo?: string | null
          responsavel_papel?: string | null
          titulo: string
          updated_at?: string
        }
        Update: {
          codigo_legado?: string | null
          created_at?: string
          cumprido?: boolean | null
          evidencia_url?: string | null
          finalizada?: boolean
          finalizada_em?: string | null
          frente?: string
          id?: string
          motivo_evidencia?: string | null
          norma?: string | null
          obrigacao_id?: string | null
          origem?: string
          prazo?: string | null
          responsavel_papel?: string | null
          titulo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "compliance_ocorrencias_obrigacao_id_fkey"
            columns: ["obrigacao_id"]
            isOneToOne: false
            referencedRelation: "compliance_obrigacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compliance_ocorrencias_responsavel_papel_fkey"
            columns: ["responsavel_papel"]
            isOneToOne: false
            referencedRelation: "compliance_papeis"
            referencedColumns: ["papel"]
          },
        ]
      }
      compliance_ocorrencias_empresas: {
        Row: {
          created_at: string
          ocorrencia_id: string
          sociedade_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ocorrencia_id: string
          sociedade_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          ocorrencia_id?: string
          sociedade_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "compliance_ocorrencias_empresas_ocorrencia_id_fkey"
            columns: ["ocorrencia_id"]
            isOneToOne: false
            referencedRelation: "compliance_ocorrencias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compliance_ocorrencias_empresas_sociedade_id_fkey"
            columns: ["sociedade_id"]
            isOneToOne: false
            referencedRelation: "sociedades"
            referencedColumns: ["id"]
          },
        ]
      }
      compliance_papeis: {
        Row: {
          created_at: string
          descricao: string | null
          papel: string
          responsavel_email: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descricao?: string | null
          papel: string
          responsavel_email?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          descricao?: string | null
          papel?: string
          responsavel_email?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      compliance_politicas: {
        Row: {
          arquivo_url: string | null
          categoria: string | null
          codigo_legado: string | null
          created_at: string
          id: string
          justificativa_sugestao: string | null
          norma_base: string | null
          proxima_revisao: string | null
          responsavel_papel: string | null
          sugestao: boolean
          titulo: string
          updated_at: string
          versao_atual: string | null
        }
        ComputedFields: never
        Insert: {
          arquivo_url?: string | null
          categoria?: string | null
          codigo_legado?: string | null
          created_at?: string
          id?: string
          justificativa_sugestao?: string | null
          norma_base?: string | null
          proxima_revisao?: string | null
          responsavel_papel?: string | null
          sugestao?: boolean
          titulo: string
          updated_at?: string
          versao_atual?: string | null
        }
        Update: {
          arquivo_url?: string | null
          categoria?: string | null
          codigo_legado?: string | null
          created_at?: string
          id?: string
          justificativa_sugestao?: string | null
          norma_base?: string | null
          proxima_revisao?: string | null
          responsavel_papel?: string | null
          sugestao?: boolean
          titulo?: string
          updated_at?: string
          versao_atual?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "compliance_politicas_responsavel_papel_fkey"
            columns: ["responsavel_papel"]
            isOneToOne: false
            referencedRelation: "compliance_papeis"
            referencedColumns: ["papel"]
          },
        ]
      }
      compliance_politicas_empresas: {
        Row: {
          created_at: string
          politica_id: string
          sociedade_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          politica_id: string
          sociedade_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          politica_id?: string
          sociedade_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "compliance_politicas_empresas_politica_id_fkey"
            columns: ["politica_id"]
            isOneToOne: false
            referencedRelation: "compliance_politicas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compliance_politicas_empresas_sociedade_id_fkey"
            columns: ["sociedade_id"]
            isOneToOne: false
            referencedRelation: "sociedades"
            referencedColumns: ["id"]
          },
        ]
      }
      compliance_politicas_versoes: {
        Row: {
          aprovado_por: string | null
          autor: string | null
          created_at: string
          data: string | null
          id: string
          link: string | null
          politica_id: string
          resumo: string | null
          updated_at: string
          versao: string
        }
        ComputedFields: never
        Insert: {
          aprovado_por?: string | null
          autor?: string | null
          created_at?: string
          data?: string | null
          id?: string
          link?: string | null
          politica_id: string
          resumo?: string | null
          updated_at?: string
          versao: string
        }
        Update: {
          aprovado_por?: string | null
          autor?: string | null
          created_at?: string
          data?: string | null
          id?: string
          link?: string | null
          politica_id?: string
          resumo?: string | null
          updated_at?: string
          versao?: string
        }
        Relationships: [
          {
            foreignKeyName: "compliance_politicas_versoes_politica_id_fkey"
            columns: ["politica_id"]
            isOneToOne: false
            referencedRelation: "compliance_politicas"
            referencedColumns: ["id"]
          },
        ]
      }
      configuracoes_app: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          chave: string
          valor: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          chave: string
          valor: string
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          chave?: string
          valor?: string
        }
        Relationships: []
      }
      contratos: {
        Row: {
          analisado_ia_em: string | null
          atualizado_em: string
          aviso: string | null
          aviso_dias: number | null
          categoria: string
          cnpj_contraparte: string | null
          codigo: string
          compliance_aprovado: string | null
          compliance_data: string | null
          compliance_fonte: string | null
          compliance_risco: string | null
          contraparte: string
          criado_em: string
          dado_pessoal: boolean
          empresas_confirmadas: boolean
          exclusividade: string | null
          fim: string | null
          fonte_dados: string | null
          id: string
          inicio: string | null
          multa: string | null
          novo_rede: boolean
          objeto: string | null
          obs: string | null
          origem: string | null
          pasta_uri: string | null
          pasta_web: string | null
          razao_social: string | null
          reajuste: string | null
          renovacao: string | null
          renovacao_meses: number | null
          resumo: string | null
          revisar_motivo: string | null
          status_manual: string | null
          subcategoria: string | null
          tipo: string
          vencimento: string | null
          vencimento_tipo: string | null
        }
        ComputedFields: never
        Insert: {
          analisado_ia_em?: string | null
          atualizado_em?: string
          aviso?: string | null
          aviso_dias?: number | null
          categoria: string
          cnpj_contraparte?: string | null
          codigo: string
          compliance_aprovado?: string | null
          compliance_data?: string | null
          compliance_fonte?: string | null
          compliance_risco?: string | null
          contraparte: string
          criado_em?: string
          dado_pessoal?: boolean
          empresas_confirmadas?: boolean
          exclusividade?: string | null
          fim?: string | null
          fonte_dados?: string | null
          id?: string
          inicio?: string | null
          multa?: string | null
          novo_rede?: boolean
          objeto?: string | null
          obs?: string | null
          origem?: string | null
          pasta_uri?: string | null
          pasta_web?: string | null
          razao_social?: string | null
          reajuste?: string | null
          renovacao?: string | null
          renovacao_meses?: number | null
          resumo?: string | null
          revisar_motivo?: string | null
          status_manual?: string | null
          subcategoria?: string | null
          tipo: string
          vencimento?: string | null
          vencimento_tipo?: string | null
        }
        Update: {
          analisado_ia_em?: string | null
          atualizado_em?: string
          aviso?: string | null
          aviso_dias?: number | null
          categoria?: string
          cnpj_contraparte?: string | null
          codigo?: string
          compliance_aprovado?: string | null
          compliance_data?: string | null
          compliance_fonte?: string | null
          compliance_risco?: string | null
          contraparte?: string
          criado_em?: string
          dado_pessoal?: boolean
          empresas_confirmadas?: boolean
          exclusividade?: string | null
          fim?: string | null
          fonte_dados?: string | null
          id?: string
          inicio?: string | null
          multa?: string | null
          novo_rede?: boolean
          objeto?: string | null
          obs?: string | null
          origem?: string | null
          pasta_uri?: string | null
          pasta_web?: string | null
          razao_social?: string | null
          reajuste?: string | null
          renovacao?: string | null
          renovacao_meses?: number | null
          resumo?: string | null
          revisar_motivo?: string | null
          status_manual?: string | null
          subcategoria?: string | null
          tipo?: string
          vencimento?: string | null
          vencimento_tipo?: string | null
        }
        Relationships: []
      }
      contratos_aditivos: {
        Row: {
          arquivo_uri: string | null
          contrato_id: string
          data_texto: string | null
          fonte: string | null
          id: string
          ordem: number | null
          quatro_palavras: string | null
          titulo: string | null
        }
        ComputedFields: never
        Insert: {
          arquivo_uri?: string | null
          contrato_id: string
          data_texto?: string | null
          fonte?: string | null
          id?: string
          ordem?: number | null
          quatro_palavras?: string | null
          titulo?: string | null
        }
        Update: {
          arquivo_uri?: string | null
          contrato_id?: string
          data_texto?: string | null
          fonte?: string | null
          id?: string
          ordem?: number | null
          quatro_palavras?: string | null
          titulo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contratos_aditivos_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "contratos"
            referencedColumns: ["id"]
          },
        ]
      }
      contratos_arquivos: {
        Row: {
          contrato_id: string
          data_texto: string | null
          id: string
          modificado_rede_em: string | null
          nome: string | null
          ordem: number | null
          reclassificado_em: string | null
          status_rede: string
          tipo: string | null
          tipo_anterior: string | null
          uri: string | null
          web: string | null
        }
        ComputedFields: never
        Insert: {
          contrato_id: string
          data_texto?: string | null
          id?: string
          modificado_rede_em?: string | null
          nome?: string | null
          ordem?: number | null
          reclassificado_em?: string | null
          status_rede?: string
          tipo?: string | null
          tipo_anterior?: string | null
          uri?: string | null
          web?: string | null
        }
        Update: {
          contrato_id?: string
          data_texto?: string | null
          id?: string
          modificado_rede_em?: string | null
          nome?: string | null
          ordem?: number | null
          reclassificado_em?: string | null
          status_rede?: string
          tipo?: string | null
          tipo_anterior?: string | null
          uri?: string | null
          web?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contratos_arquivos_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "contratos"
            referencedColumns: ["id"]
          },
        ]
      }
      contratos_empresas: {
        Row: {
          contrato_id: string
          sociedade_id: string
        }
        ComputedFields: never
        Insert: {
          contrato_id: string
          sociedade_id: string
        }
        Update: {
          contrato_id?: string
          sociedade_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contratos_empresas_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_empresas_sociedade_id_fkey"
            columns: ["sociedade_id"]
            isOneToOne: false
            referencedRelation: "sociedades"
            referencedColumns: ["id"]
          },
        ]
      }
      leituras_ia: {
        Row: {
          arquivo_id: string
          created_at: string
          id: string
          modelo: string
          resultado: NonNullable<Json>
          revisado_em: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          arquivo_id: string
          created_at?: string
          id?: string
          modelo: string
          resultado: NonNullable<Json>
          revisado_em?: string | null
          status?: string
        }
        Update: {
          arquivo_id?: string
          created_at?: string
          id?: string
          modelo?: string
          resultado?: NonNullable<Json>
          revisado_em?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "leituras_ia_arquivo_id_fkey"
            columns: ["arquivo_id"]
            isOneToOne: false
            referencedRelation: "sharepoint_arquivos"
            referencedColumns: ["id"]
          },
        ]
      }
      leituras_ia_contratos: {
        Row: {
          arquivos_lidos: NonNullable<Json>
          contrato_atualizado_em: string | null
          contrato_id: string
          criado_em: string
          criado_por: string
          decidido_em: string | null
          decidido_por: string | null
          id: string
          lote_id: string
          modelo: string
          processamento: string
          resultado: NonNullable<Json>
          status: string
        }
        ComputedFields: never
        Insert: {
          arquivos_lidos?: NonNullable<Json>
          contrato_atualizado_em?: string | null
          contrato_id: string
          criado_em?: string
          criado_por?: string
          decidido_em?: string | null
          decidido_por?: string | null
          id?: string
          lote_id?: string
          modelo: string
          processamento?: string
          resultado?: NonNullable<Json>
          status?: string
        }
        Update: {
          arquivos_lidos?: NonNullable<Json>
          contrato_atualizado_em?: string | null
          contrato_id?: string
          criado_em?: string
          criado_por?: string
          decidido_em?: string | null
          decidido_por?: string | null
          id?: string
          lote_id?: string
          modelo?: string
          processamento?: string
          resultado?: NonNullable<Json>
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "leituras_ia_contratos_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "contratos"
            referencedColumns: ["id"]
          },
        ]
      }
      organograma_posicoes: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          camada: number
          coluna: number
          id: string
          no_chave: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          camada: number
          coluna: number
          id?: string
          no_chave: string
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          camada?: number
          coluna?: number
          id?: string
          no_chave?: string
        }
        Relationships: []
      }
      processos: {
        Row: {
          abertura: string | null
          area: string | null
          atualizado_em: string
          atualizado_por: string | null
          classe: string | null
          codigo_legado: string | null
          contraria: string | null
          criado_em: string
          escritorio: string | null
          id: string
          numero: string | null
          objeto: string | null
          orgao: string | null
          origem: string | null
          parte_processo: string | null
          pasta: string | null
          polo: string | null
          responsavel: string | null
          revisar_motivo: string | null
          risco: string | null
          status: string
          tipo: string
          titulo: string
          tribunal: string | null
          valor_causa: number | null
          valor_risco: number | null
        }
        ComputedFields: never
        Insert: {
          abertura?: string | null
          area?: string | null
          atualizado_em?: string
          atualizado_por?: string | null
          classe?: string | null
          codigo_legado?: string | null
          contraria?: string | null
          criado_em?: string
          escritorio?: string | null
          id?: string
          numero?: string | null
          objeto?: string | null
          orgao?: string | null
          origem?: string | null
          parte_processo?: string | null
          pasta?: string | null
          polo?: string | null
          responsavel?: string | null
          revisar_motivo?: string | null
          risco?: string | null
          status?: string
          tipo?: string
          titulo: string
          tribunal?: string | null
          valor_causa?: number | null
          valor_risco?: number | null
        }
        Update: {
          abertura?: string | null
          area?: string | null
          atualizado_em?: string
          atualizado_por?: string | null
          classe?: string | null
          codigo_legado?: string | null
          contraria?: string | null
          criado_em?: string
          escritorio?: string | null
          id?: string
          numero?: string | null
          objeto?: string | null
          orgao?: string | null
          origem?: string | null
          parte_processo?: string | null
          pasta?: string | null
          polo?: string | null
          responsavel?: string | null
          revisar_motivo?: string | null
          risco?: string | null
          status?: string
          tipo?: string
          titulo?: string
          tribunal?: string | null
          valor_causa?: number | null
          valor_risco?: number | null
        }
        Relationships: []
      }
      processos_andamentos: {
        Row: {
          criado_em: string
          data: string | null
          destinatarios: string | null
          djen_id: string | null
          fonte: string | null
          id: string
          link: string | null
          novo: boolean
          processo_id: string
          resumo: string | null
          texto: string | null
          tipo: string | null
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          data?: string | null
          destinatarios?: string | null
          djen_id?: string | null
          fonte?: string | null
          id?: string
          link?: string | null
          novo?: boolean
          processo_id: string
          resumo?: string | null
          texto?: string | null
          tipo?: string | null
        }
        Update: {
          criado_em?: string
          data?: string | null
          destinatarios?: string | null
          djen_id?: string | null
          fonte?: string | null
          id?: string
          link?: string | null
          novo?: boolean
          processo_id?: string
          resumo?: string | null
          texto?: string | null
          tipo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "processos_andamentos_processo_id_fkey"
            columns: ["processo_id"]
            isOneToOne: false
            referencedRelation: "processos"
            referencedColumns: ["id"]
          },
        ]
      }
      processos_andamentos_comentarios: {
        Row: {
          andamento_id: string
          autor: string | null
          data: string
          id: string
          texto: string
        }
        ComputedFields: never
        Insert: {
          andamento_id: string
          autor?: string | null
          data?: string
          id?: string
          texto: string
        }
        Update: {
          andamento_id?: string
          autor?: string | null
          data?: string
          id?: string
          texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "processos_andamentos_comentarios_andamento_id_fkey"
            columns: ["andamento_id"]
            isOneToOne: false
            referencedRelation: "processos_andamentos"
            referencedColumns: ["id"]
          },
        ]
      }
      processos_empresas: {
        Row: {
          processo_id: string
          sociedade_id: string
        }
        ComputedFields: never
        Insert: {
          processo_id: string
          sociedade_id: string
        }
        Update: {
          processo_id?: string
          sociedade_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "processos_empresas_processo_id_fkey"
            columns: ["processo_id"]
            isOneToOne: false
            referencedRelation: "processos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "processos_empresas_sociedade_id_fkey"
            columns: ["sociedade_id"]
            isOneToOne: false
            referencedRelation: "sociedades"
            referencedColumns: ["id"]
          },
        ]
      }
      processos_prazos: {
        Row: {
          criado_em: string
          cumprido_em: string | null
          data: string
          descricao: string | null
          id: string
          processo_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          cumprido_em?: string | null
          data: string
          descricao?: string | null
          id?: string
          processo_id: string
        }
        Update: {
          criado_em?: string
          cumprido_em?: string | null
          data?: string
          descricao?: string | null
          id?: string
          processo_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "processos_prazos_processo_id_fkey"
            columns: ["processo_id"]
            isOneToOne: false
            referencedRelation: "processos"
            referencedColumns: ["id"]
          },
        ]
      }
      procuracoes: {
        Row: {
          codigo: string | null
          created_at: string
          direcao: string | null
          emissao: string | null
          id: string
          instrumento: string | null
          irrevogavel: boolean | null
          limite: boolean | null
          limite_texto: string | null
          outorgado: string | null
          outorgante: string | null
          poderes: string | null
          sigla_outorgante: string | null
          status: string | null
          substabelece: boolean | null
          validade: string | null
          validade_texto: string | null
        }
        ComputedFields: never
        Insert: {
          codigo?: string | null
          created_at?: string
          direcao?: string | null
          emissao?: string | null
          id?: string
          instrumento?: string | null
          irrevogavel?: boolean | null
          limite?: boolean | null
          limite_texto?: string | null
          outorgado?: string | null
          outorgante?: string | null
          poderes?: string | null
          sigla_outorgante?: string | null
          status?: string | null
          substabelece?: boolean | null
          validade?: string | null
          validade_texto?: string | null
        }
        Update: {
          codigo?: string | null
          created_at?: string
          direcao?: string | null
          emissao?: string | null
          id?: string
          instrumento?: string | null
          irrevogavel?: boolean | null
          limite?: boolean | null
          limite_texto?: string | null
          outorgado?: string | null
          outorgante?: string | null
          poderes?: string | null
          sigla_outorgante?: string | null
          status?: string | null
          substabelece?: boolean | null
          validade?: string | null
          validade_texto?: string | null
        }
        Relationships: []
      }
      procuracoes_observacoes: {
        Row: {
          data: string | null
          id: string
          procuracao_id: string
          texto: string | null
        }
        ComputedFields: never
        Insert: {
          data?: string | null
          id?: string
          procuracao_id: string
          texto?: string | null
        }
        Update: {
          data?: string | null
          id?: string
          procuracao_id?: string
          texto?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "procuracoes_observacoes_procuracao_id_fkey"
            columns: ["procuracao_id"]
            isOneToOne: false
            referencedRelation: "procuracoes"
            referencedColumns: ["id"]
          },
        ]
      }
      sharepoint_arquivos: {
        Row: {
          ato_id: string | null
          created_at: string
          etiquetas: string | null
          id: string
          item_id: string
          modificado_em: string | null
          motivo: string | null
          nome: string | null
          numero_detectado: number | null
          papel: string | null
          possivel_versao_de: number | null
          sociedade_id: string
          sociedade_sugerida: string | null
          status: string
          status_manual: boolean
          subpasta: string | null
          visto_em: string | null
          web_url: string | null
        }
        ComputedFields: never
        Insert: {
          ato_id?: string | null
          created_at?: string
          etiquetas?: string | null
          id?: string
          item_id: string
          modificado_em?: string | null
          motivo?: string | null
          nome?: string | null
          numero_detectado?: number | null
          papel?: string | null
          possivel_versao_de?: number | null
          sociedade_id: string
          sociedade_sugerida?: string | null
          status?: string
          status_manual?: boolean
          subpasta?: string | null
          visto_em?: string | null
          web_url?: string | null
        }
        Update: {
          ato_id?: string | null
          created_at?: string
          etiquetas?: string | null
          id?: string
          item_id?: string
          modificado_em?: string | null
          motivo?: string | null
          nome?: string | null
          numero_detectado?: number | null
          papel?: string | null
          possivel_versao_de?: number | null
          sociedade_id?: string
          sociedade_sugerida?: string | null
          status?: string
          status_manual?: boolean
          subpasta?: string | null
          visto_em?: string | null
          web_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sharepoint_arquivos_ato_id_fkey"
            columns: ["ato_id"]
            isOneToOne: false
            referencedRelation: "atos_societarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sharepoint_arquivos_sociedade_id_fkey"
            columns: ["sociedade_id"]
            isOneToOne: false
            referencedRelation: "sociedades"
            referencedColumns: ["id"]
          },
        ]
      }
      sociedades: {
        Row: {
          administracao: string | null
          ato_vigente: number | null
          camada_organograma: number | null
          capital_social: string | null
          cnpj: string | null
          created_at: string
          data_inicio: string | null
          externa: boolean
          id: string
          nire: string | null
          nome: string
          nome_fantasia: string | null
          objeto_social: string | null
          ordem: number
          ordem_organograma: number | null
          ordenacao_atos: string
          pasta_uri: string | null
          pasta_url: string | null
          prazo: string | null
          sede: string | null
          sigla: string
          subpastas_atos: string | null
          tipo_societario: string | null
          vigente_texto: string | null
        }
        ComputedFields: never
        Insert: {
          administracao?: string | null
          ato_vigente?: number | null
          camada_organograma?: number | null
          capital_social?: string | null
          cnpj?: string | null
          created_at?: string
          data_inicio?: string | null
          externa?: boolean
          id?: string
          nire?: string | null
          nome: string
          nome_fantasia?: string | null
          objeto_social?: string | null
          ordem?: number
          ordem_organograma?: number | null
          ordenacao_atos?: string
          pasta_uri?: string | null
          pasta_url?: string | null
          prazo?: string | null
          sede?: string | null
          sigla: string
          subpastas_atos?: string | null
          tipo_societario?: string | null
          vigente_texto?: string | null
        }
        Update: {
          administracao?: string | null
          ato_vigente?: number | null
          camada_organograma?: number | null
          capital_social?: string | null
          cnpj?: string | null
          created_at?: string
          data_inicio?: string | null
          externa?: boolean
          id?: string
          nire?: string | null
          nome?: string
          nome_fantasia?: string | null
          objeto_social?: string | null
          ordem?: number
          ordem_organograma?: number | null
          ordenacao_atos?: string
          pasta_uri?: string | null
          pasta_url?: string | null
          prazo?: string | null
          sede?: string | null
          sigla?: string
          subpastas_atos?: string | null
          tipo_societario?: string | null
          vigente_texto?: string | null
        }
        Relationships: []
      }
      socios: {
        Row: {
          camada_organograma: number | null
          cor_organograma: string | null
          created_at: string
          documento: string | null
          grupo_consolidado: string | null
          id: string
          mostrar_no_organograma: boolean
          nome: string
          nome_exibicao: string | null
          ordem_organograma: number | null
          percentual: number | null
          quotas: string | null
          rotulo_organograma: string | null
          sociedade_id: string
          sociedade_socia_id: string | null
        }
        ComputedFields: never
        Insert: {
          camada_organograma?: number | null
          cor_organograma?: string | null
          created_at?: string
          documento?: string | null
          grupo_consolidado?: string | null
          id?: string
          mostrar_no_organograma?: boolean
          nome: string
          nome_exibicao?: string | null
          ordem_organograma?: number | null
          percentual?: number | null
          quotas?: string | null
          rotulo_organograma?: string | null
          sociedade_id: string
          sociedade_socia_id?: string | null
        }
        Update: {
          camada_organograma?: number | null
          cor_organograma?: string | null
          created_at?: string
          documento?: string | null
          grupo_consolidado?: string | null
          id?: string
          mostrar_no_organograma?: boolean
          nome?: string
          nome_exibicao?: string | null
          ordem_organograma?: number | null
          percentual?: number | null
          quotas?: string | null
          rotulo_organograma?: string | null
          sociedade_id?: string
          sociedade_socia_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "socios_sociedade_id_fkey"
            columns: ["sociedade_id"]
            isOneToOne: false
            referencedRelation: "sociedades"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "socios_sociedade_socia_id_fkey"
            columns: ["sociedade_socia_id"]
            isOneToOne: false
            referencedRelation: "sociedades"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefas: {
        Row: {
          atualizado_em: string
          concluida_em: string | null
          criado_em: string
          criado_por: string | null
          descricao: string | null
          id: string
          origem_chave: string | null
          origem_id: string | null
          origem_tipo: string
          prazo: string | null
          prioridade: string
          responsavel_email: string | null
          status: string
          titulo: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          concluida_em?: string | null
          criado_em?: string
          criado_por?: string | null
          descricao?: string | null
          id?: string
          origem_chave?: string | null
          origem_id?: string | null
          origem_tipo?: string
          prazo?: string | null
          prioridade?: string
          responsavel_email?: string | null
          status?: string
          titulo: string
        }
        Update: {
          atualizado_em?: string
          concluida_em?: string | null
          criado_em?: string
          criado_por?: string | null
          descricao?: string | null
          id?: string
          origem_chave?: string | null
          origem_id?: string | null
          origem_tipo?: string
          prazo?: string | null
          prioridade?: string
          responsavel_email?: string | null
          status?: string
          titulo?: string
        }
        Relationships: []
      }
      usuarios_autorizados: {
        Row: {
          email: string
          nome: string
          perfil: string
        }
        ComputedFields: never
        Insert: {
          email: string
          nome: string
          perfil?: string
        }
        Update: {
          email?: string
          nome?: string
          perfil?: string
        }
        Relationships: []
      }
      wealth_bens: {
        Row: {
          acordo_socios: boolean | null
          beneficiarios: string | null
          classe: string
          comunicacao: string | null
          data_base: string | null
          descricao: string | null
          familia_id: string
          id: string
          ordem: number
          pendencia: string | null
          titularidade: string
          uf: string | null
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          acordo_socios?: boolean | null
          beneficiarios?: string | null
          classe?: string
          comunicacao?: string | null
          data_base?: string | null
          descricao?: string | null
          familia_id: string
          id?: string
          ordem?: number
          pendencia?: string | null
          titularidade?: string
          uf?: string | null
          valor?: number | null
        }
        Update: {
          acordo_socios?: boolean | null
          beneficiarios?: string | null
          classe?: string
          comunicacao?: string | null
          data_base?: string | null
          descricao?: string | null
          familia_id?: string
          id?: string
          ordem?: number
          pendencia?: string | null
          titularidade?: string
          uf?: string | null
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "wealth_bens_familia_id_fkey"
            columns: ["familia_id"]
            isOneToOne: false
            referencedRelation: "wealth_familias"
            referencedColumns: ["id"]
          },
        ]
      }
      wealth_dividas: {
        Row: {
          credor: string | null
          descricao: string | null
          familia_id: string
          id: string
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          credor?: string | null
          descricao?: string | null
          familia_id: string
          id?: string
          valor?: number | null
        }
        Update: {
          credor?: string | null
          descricao?: string | null
          familia_id?: string
          id?: string
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "wealth_dividas_familia_id_fkey"
            columns: ["familia_id"]
            isOneToOne: false
            referencedRelation: "wealth_familias"
            referencedColumns: ["id"]
          },
        ]
      }
      wealth_estruturas: {
        Row: {
          descricao: string | null
          familia_id: string
          id: string
          jurisdicao: string | null
          nome: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          descricao?: string | null
          familia_id: string
          id?: string
          jurisdicao?: string | null
          nome?: string | null
          tipo?: string
        }
        Update: {
          descricao?: string | null
          familia_id?: string
          id?: string
          jurisdicao?: string | null
          nome?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "wealth_estruturas_familia_id_fkey"
            columns: ["familia_id"]
            isOneToOne: false
            referencedRelation: "wealth_familias"
            referencedColumns: ["id"]
          },
        ]
      }
      wealth_eventos: {
        Row: {
          data: string | null
          familia_id: string
          id: string
          texto: string | null
        }
        ComputedFields: never
        Insert: {
          data?: string | null
          familia_id: string
          id?: string
          texto?: string | null
        }
        Update: {
          data?: string | null
          familia_id?: string
          id?: string
          texto?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wealth_eventos_familia_id_fkey"
            columns: ["familia_id"]
            isOneToOne: false
            referencedRelation: "wealth_familias"
            referencedColumns: ["id"]
          },
        ]
      }
      wealth_familias: {
        Row: {
          aliquotas: NonNullable<Json>
          atualizado_em: string
          atualizado_por: string | null
          cliente_ref: string | null
          codigo: string
          criado_em: string
          exemplo: boolean
          id: string
          nome: string
          pacto: boolean
          premissas: NonNullable<Json>
          premissas2: NonNullable<Json>
          responsavel: string | null
          testamento: boolean
          titular_estado_civil: string | null
          titular_nascimento: string | null
          titular_nome: string | null
          titular_profissao: string | null
          titular_regime: string | null
          titular_residencia_fiscal: string | null
          titular_uf: string | null
        }
        ComputedFields: never
        Insert: {
          aliquotas?: NonNullable<Json>
          atualizado_em?: string
          atualizado_por?: string | null
          cliente_ref?: string | null
          codigo: string
          criado_em?: string
          exemplo?: boolean
          id?: string
          nome: string
          pacto?: boolean
          premissas?: NonNullable<Json>
          premissas2?: NonNullable<Json>
          responsavel?: string | null
          testamento?: boolean
          titular_estado_civil?: string | null
          titular_nascimento?: string | null
          titular_nome?: string | null
          titular_profissao?: string | null
          titular_regime?: string | null
          titular_residencia_fiscal?: string | null
          titular_uf?: string | null
        }
        Update: {
          aliquotas?: NonNullable<Json>
          atualizado_em?: string
          atualizado_por?: string | null
          cliente_ref?: string | null
          codigo?: string
          criado_em?: string
          exemplo?: boolean
          id?: string
          nome?: string
          pacto?: boolean
          premissas?: NonNullable<Json>
          premissas2?: NonNullable<Json>
          responsavel?: string | null
          testamento?: boolean
          titular_estado_civil?: string | null
          titular_nascimento?: string | null
          titular_nome?: string | null
          titular_profissao?: string | null
          titular_regime?: string | null
          titular_residencia_fiscal?: string | null
          titular_uf?: string | null
        }
        Relationships: []
      }
      wealth_guia_temas: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          base_legal: string | null
          codigo: string
          explicacao: string | null
          id: string
          ordem: number
          pergunta: string | null
          resposta: string | null
          resumo: string | null
          revisado_em: string | null
          titulo: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          base_legal?: string | null
          codigo: string
          explicacao?: string | null
          id?: string
          ordem?: number
          pergunta?: string | null
          resposta?: string | null
          resumo?: string | null
          revisado_em?: string | null
          titulo: string
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          base_legal?: string | null
          codigo?: string
          explicacao?: string | null
          id?: string
          ordem?: number
          pergunta?: string | null
          resposta?: string | null
          resumo?: string | null
          revisado_em?: string | null
          titulo?: string
        }
        Relationships: []
      }
      wealth_membros: {
        Row: {
          familia_id: string
          id: string
          incapaz: boolean
          nascimento: string | null
          nome: string | null
          ordem: number
          parentesco: string
        }
        ComputedFields: never
        Insert: {
          familia_id: string
          id?: string
          incapaz?: boolean
          nascimento?: string | null
          nome?: string | null
          ordem?: number
          parentesco?: string
        }
        Update: {
          familia_id?: string
          id?: string
          incapaz?: boolean
          nascimento?: string | null
          nome?: string | null
          ordem?: number
          parentesco?: string
        }
        Relationships: [
          {
            foreignKeyName: "wealth_membros_familia_id_fkey"
            columns: ["familia_id"]
            isOneToOne: false
            referencedRelation: "wealth_familias"
            referencedColumns: ["id"]
          },
        ]
      }
      wealth_plano: {
        Row: {
          complexo: boolean
          etapa: string
          familia_id: string
          id: string
          juridico: boolean
          ordem: number
          origem: string | null
          prazo: string | null
          responsavel: string | null
          status: string
          tarefa_id: string | null
        }
        ComputedFields: never
        Insert: {
          complexo?: boolean
          etapa: string
          familia_id: string
          id?: string
          juridico?: boolean
          ordem?: number
          origem?: string | null
          prazo?: string | null
          responsavel?: string | null
          status?: string
          tarefa_id?: string | null
        }
        Update: {
          complexo?: boolean
          etapa?: string
          familia_id?: string
          id?: string
          juridico?: boolean
          ordem?: number
          origem?: string | null
          prazo?: string | null
          responsavel?: string | null
          status?: string
          tarefa_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wealth_plano_familia_id_fkey"
            columns: ["familia_id"]
            isOneToOne: false
            referencedRelation: "wealth_familias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wealth_plano_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "tarefas"
            referencedColumns: ["id"]
          },
        ]
      }
      wealth_textos: {
        Row: {
          aba: string | null
          atualizado_em: string
          atualizado_por: string | null
          chave: string
          grupo: string
          id: string
          nivel: string | null
          ordem: number
          secao: string | null
          tema_codigo: string | null
          texto: string
        }
        ComputedFields: never
        Insert: {
          aba?: string | null
          atualizado_em?: string
          atualizado_por?: string | null
          chave: string
          grupo: string
          id?: string
          nivel?: string | null
          ordem?: number
          secao?: string | null
          tema_codigo?: string | null
          texto?: string
        }
        Update: {
          aba?: string | null
          atualizado_em?: string
          atualizado_por?: string | null
          chave?: string
          grupo?: string
          id?: string
          nivel?: string | null
          ordem?: number
          secao?: string | null
          tema_codigo?: string | null
          texto?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      alterar_versao_assinada: {
        Args: { p_arquivo_id: string; p_ato_id?: string }
        Returns: undefined
      }
      cadastrar_contraparte_rede: {
        Args: {
          p_categoria: string
          p_empresa: string
          p_nome: string
          p_subcategoria: string
          p_tipo: string
          p_uri: string
          p_web: string
        }
        Returns: string
      }
      decidir_leitura_ia: {
        Args: { p_acao: string; p_dados?: Json; p_leitura_id: string }
        Returns: number
      }
      decidir_leitura_ia_contrato: {
        Args: { p_aprovar: boolean; p_campos: string[]; p_leitura_id: string }
        Returns: undefined
      }
      desfazer_reclassificacao_contratos: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      listar_responsaveis: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          nome: string
        }[]
      }
      reclassificar_arquivos_contratos: {
        Args: { p_mudancas: Json }
        Returns: number
      }
      responsavel_autorizado: { Args: { p_email: string }; Returns: boolean }
      sincronizar_arquivos_contrato: {
        Args: { p_arquivos: Json; p_contrato: string; p_sumidos: string[] }
        Returns: undefined
      }
      usuario_autorizado: { Args: Record<PropertyKey, never>; Returns: boolean }
      vincular_arquivo_societario: {
        Args: { p_arquivo_id: string; p_ato_id: string }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
