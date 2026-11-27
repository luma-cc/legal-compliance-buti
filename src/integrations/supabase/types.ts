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
      alertas_societarios: {
        Row: {
          created_at: string
          id: string
          resolvido: boolean
          sociedade_id: string
          texto: string
        }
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
          arquivo_nome: string | null
          arquivo_url: string | null
          atos: string | null
          created_at: string
          data_efeitos: string | null
          data_registro: string | null
          id: string
          numero: number
          resumo: string | null
          sociedade_id: string
          titulo: string
        }
        Insert: {
          arquivo_nome?: string | null
          arquivo_url?: string | null
          atos?: string | null
          created_at?: string
          data_efeitos?: string | null
          data_registro?: string | null
          id?: string
          numero: number
          resumo?: string | null
          sociedade_id: string
          titulo: string
        }
        Update: {
          arquivo_nome?: string | null
          arquivo_url?: string | null
          atos?: string | null
          created_at?: string
          data_efeitos?: string | null
          data_registro?: string | null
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
      sociedades: {
        Row: {
          administracao: string | null
          ato_vigente: number | null
          capital_social: string | null
          cnpj: string | null
          created_at: string
          data_inicio: string | null
          id: string
          nire: string | null
          nome: string
          nome_fantasia: string | null
          objeto_social: string | null
          ordem: number
          prazo: string | null
          sede: string | null
          sigla: string
          tipo_societario: string | null
        }
        Insert: {
          administracao?: string | null
          ato_vigente?: number | null
          capital_social?: string | null
          cnpj?: string | null
          created_at?: string
          data_inicio?: string | null
          id?: string
          nire?: string | null
          nome: string
          nome_fantasia?: string | null
          objeto_social?: string | null
          ordem?: number
          prazo?: string | null
          sede?: string | null
          sigla: string
          tipo_societario?: string | null
        }
        Update: {
          administracao?: string | null
          ato_vigente?: number | null
          capital_social?: string | null
          cnpj?: string | null
          created_at?: string
          data_inicio?: string | null
          id?: string
          nire?: string | null
          nome?: string
          nome_fantasia?: string | null
          objeto_social?: string | null
          ordem?: number
          prazo?: string | null
          sede?: string | null
          sigla?: string
          tipo_societario?: string | null
        }
        Relationships: []
      }
      socios: {
        Row: {
          created_at: string
          id: string
          nome: string
          percentual: number | null
          quotas: string | null
          sociedade_id: string
          sociedade_socia_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          nome: string
          percentual?: number | null
          quotas?: string | null
          sociedade_id: string
          sociedade_socia_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
          percentual?: number | null
          quotas?: string | null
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
      usuarios_autorizados: {
        Row: {
          email: string
          nome: string
          perfil: string
        }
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      usuario_autorizado: { Args: never; Returns: boolean }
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
