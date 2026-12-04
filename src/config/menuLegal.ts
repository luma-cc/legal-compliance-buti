import type { LucideIcon } from "lucide-react";
import { LayoutDashboard, FileText, Users, Building2, Scale, Network, ShieldCheck } from "lucide-react";
import { ROTAS_LEGAL as rotas, type RotaLegal } from "./rotas";

export interface SubitemMenu {
  id: string;
  titulo: string;
  to: RotaLegal;
  subitens?: SubitemMenu[];
  /** Shown disabled with "Em breve"; `to` is not followed. */
  emBreve?: boolean;
}
export interface ItemMenu extends SubitemMenu {
  descricao: string;
  icone: LucideIcon;
  prefixo: string;
  /** Clicking the group title opens `to` and expands the submenu. */
  tituloNavega?: boolean;
}

// Home and sidebar share this ordered hierarchy.
export const MENU_LEGAL: ItemMenu[] = [
  {
    id: "visao-geral", titulo: "Visão geral", descricao: "Painel, Tarefas, Vencimentos, Fila de revisão.",
    icone: LayoutDashboard, prefixo: "/legal/visao-geral", to: rotas.painel, tituloNavega: true,
    subitens: [
      { id: "tarefas", titulo: "Tarefas", to: rotas.tarefas },
      { id: "vencimentos", titulo: "Vencimentos", to: rotas.vencimentos },
      { id: "fila-revisao", titulo: "Fila de revisão", to: rotas.filaRevisao },
    ],
  },
  {
    id: "societario", titulo: "Societário", descricao: "Contratos sociais, Agenda societária, Procurações, Organograma.",
    icone: Building2, prefixo: "/legal/societario", to: rotas.contratosSociais,
    subitens: [
      { id: "contratos-sociais", titulo: "Contratos sociais", to: rotas.contratosSociais },
      { id: "agenda", titulo: "Agenda societária", to: rotas.agenda },
      { id: "procuracoes", titulo: "Procurações", to: rotas.procuracoes },
      { id: "organograma", titulo: "Organograma", to: rotas.organograma },
    ],
  },
  {
    id: "contratos", titulo: "Contratos", descricao: "Painel, Vencimentos, Todos, Fornecedores, Parcerias, MFO, Asset, Gente (MoU), Modelos e padrões, Banco de cláusulas, Configurações.",
    icone: FileText, prefixo: "/legal/contratos", to: rotas.contratosPainel,
    subitens: [
      { id: "contratos-painel", titulo: "Painel", to: rotas.contratosPainel },
      { id: "contratos-vencimentos", titulo: "Vencimentos", to: rotas.contratosVencimentos },
      { id: "todos", titulo: "Todos", to: rotas.todos },
      { id: "fornecedores", titulo: "Fornecedores", to: rotas.fornecedores },
      { id: "parcerias", titulo: "Parcerias", to: rotas.parcerias },
      { id: "mfo", titulo: "MFO", to: rotas.mfo, subitens: [
        { id: "clientes", titulo: "Clientes (Compliance)", to: rotas.clientes },
      ] },
      { id: "asset", titulo: "Asset", to: rotas.asset },
      { id: "gente", titulo: "Gente (MoU)", to: rotas.gente },
      { id: "modelos", titulo: "Modelos e padrões", to: rotas.modelos },
      { id: "clausulas", titulo: "Banco de cláusulas", to: rotas.clausulas },
      { id: "contratos-configuracoes", titulo: "Configurações", to: rotas.contratosConfiguracoes },
    ],
  },
  {
    id: "wealth-planning", titulo: "Wealth planning", descricao: "Famílias, Guia de estudo.",
    icone: Users, prefixo: "/legal/wealth-planning", to: rotas.familias,
    subitens: [
      { id: "familias", titulo: "Famílias", to: rotas.familias },
      { id: "guia", titulo: "Guia de estudo", to: rotas.guia },
    ],
  },
  {
    id: "compliance", titulo: "Compliance", descricao: "Visão geral, Agenda regulatória, Políticas e normativos.",
    icone: ShieldCheck, prefixo: "/legal/compliance", to: rotas.complianceVisao,
    subitens: [
      { id: "compliance-visao", titulo: "Visão geral", to: rotas.complianceVisao },
      { id: "agenda-regulatoria", titulo: "Agenda regulatória", to: rotas.agendaRegulatoria },
      { id: "politicas", titulo: "Políticas e normativos", to: rotas.politicas },
      { id: "compliance-configuracoes", titulo: "Configurações", to: rotas.complianceConfiguracoes },
      { id: "atualizacoes-cadastrais", titulo: "Atualizações cadastrais", to: rotas.complianceVisao, emBreve: true },
      { id: "qdd", titulo: "QDD", to: rotas.complianceVisao, emBreve: true },
      { id: "atas-comites", titulo: "Atas de comitês", to: rotas.complianceVisao, emBreve: true },
      { id: "canal-denuncias", titulo: "Canal de Denúncias", to: rotas.complianceVisao, emBreve: true },
      { id: "kyc", titulo: "KYC/KYE/KYP", to: rotas.complianceVisao, emBreve: true },
    ],
  },
  {
    id: "contencioso", titulo: "Contencioso", descricao: "Processos.",
    icone: Scale, prefixo: "/legal/contencioso", to: rotas.processos,
  },
  {
    id: "ferramentas", titulo: "Ferramentas", descricao: "Rede e análise IA.",
    icone: Network, prefixo: "/legal/ferramentas", to: rotas.rede,
    subitens: [{ id: "rede", titulo: "Rede e análise IA", to: rotas.rede }],
  },
];
