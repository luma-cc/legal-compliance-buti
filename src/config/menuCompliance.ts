import { LayoutDashboard, CalendarClock, BookOpen, Settings, UserCheck, ClipboardList, FileSignature, Megaphone } from "lucide-react";
import type { ItemMenu } from "./menuLegal";
import { ROTAS_LEGAL as rotas } from "./rotas";

// Top-level COMPLIANCE section: each entry is a direct destination; emBreve entries are disabled.
export const MENU_COMPLIANCE: ItemMenu[] = [
  { id: "compliance-visao", titulo: "Visão geral", descricao: "Pendências e indicadores do Compliance.", icone: LayoutDashboard, prefixo: rotas.complianceVisao, to: rotas.complianceVisao },
  { id: "agenda-regulatoria", titulo: "Agenda regulatória", descricao: "Obrigações e ocorrências por frente.", icone: CalendarClock, prefixo: rotas.agendaRegulatoria, to: rotas.agendaRegulatoria },
  { id: "politicas", titulo: "Políticas e normativos", descricao: "Políticas, versões e revisões.", icone: BookOpen, prefixo: rotas.politicas, to: rotas.politicas },
  { id: "compliance-configuracoes", titulo: "Configurações", descricao: "Papéis e responsáveis.", icone: Settings, prefixo: rotas.complianceConfiguracoes, to: rotas.complianceConfiguracoes },
  { id: "atualizacoes-cadastrais", titulo: "Atualizações cadastrais", descricao: "", icone: UserCheck, prefixo: "#", to: rotas.complianceVisao, emBreve: true },
  { id: "qdd", titulo: "QDD", descricao: "", icone: ClipboardList, prefixo: "#", to: rotas.complianceVisao, emBreve: true },
  { id: "atas-comites", titulo: "Atas de comitês", descricao: "", icone: FileSignature, prefixo: "#", to: rotas.complianceVisao, emBreve: true },
  { id: "canal-denuncias", titulo: "Canal de denúncias", descricao: "", icone: Megaphone, prefixo: "#", to: rotas.complianceVisao, emBreve: true },
];
