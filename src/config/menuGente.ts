import { Users, CalendarOff, Award, BarChart3, ClipboardList } from "lucide-react";
import type { ItemMenu } from "./menuLegal";
import { ROTAS_LEGAL as rotas } from "./rotas";

// GENTE-GESTÃO section: placeholders only (no screens or tables yet).
const emBreve = (id: string, titulo: string, icone: ItemMenu["icone"]): ItemMenu =>
  ({ id, titulo, descricao: "", icone, prefixo: "#", to: rotas.painel, emBreve: true });

export const MENU_GENTE: ItemMenu[] = [
  emBreve("pessoas-equipes", "Pessoas e equipes", Users),
  emBreve("ausencias", "Ausências e home office", CalendarOff),
  emBreve("certificacoes", "Certificações", Award),
  emBreve("painel-mis", "Painel MIS", BarChart3),
  emBreve("formularios", "Formulários", ClipboardList),
];
