import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu,
  SidebarMenuButton, SidebarMenuItem, SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem, SidebarSeparator, useSidebar,
} from "@/components/ui/sidebar";
import { MENU_LEGAL, type ItemMenu, type SubitemMenu } from "@/config/menuLegal";
import { MENU_COMPLIANCE } from "@/config/menuCompliance";
import { MENU_GENTE } from "@/config/menuGente";

function Subitem({ item }: { item: SubitemMenu }) {
  if (item.emBreve) return (
    <SidebarMenuSubItem>
      <span aria-disabled="true" className="flex h-7 items-center justify-between gap-2 px-2 text-sm text-sidebar-foreground/40">
        <span className="truncate">{item.titulo}</span><span className="shrink-0 text-[10px] uppercase tracking-wide">Em breve</span>
      </span>
    </SidebarMenuSubItem>
  );
  return <SubitemAtivo item={item} />;
}

function SubitemAtivo({ item }: { item: SubitemMenu }) {
  const { isMobile, setOpenMobile } = useSidebar();
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const ativo = pathname === item.to || pathname.startsWith(`${item.to}/`);
  const [aberto, setAberto] = useState(ativo);
  useEffect(() => { if (ativo) setAberto(true); }, [ativo]);
  const temSubitens = Boolean(item.subitens?.length);
  return (
    <SidebarMenuSubItem>
      <div className="flex items-center">
        <SidebarMenuSubButton asChild isActive={ativo} className="min-w-0 flex-1">
          <Link to={item.to} onClick={() => { if (isMobile) setOpenMobile(false); }}><span>{item.titulo}</span></Link>
        </SidebarMenuSubButton>
        {temSubitens && <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" aria-label={`${aberto ? "Recolher" : "Expandir"} ${item.titulo}`} aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>
          <ChevronDown className={`h-4 w-4 transition-transform ${aberto ? "" : "-rotate-90"}`} />
        </Button>}
      </div>
      {temSubitens && aberto && <SidebarMenuSub className="mr-0 ml-2 px-1">{item.subitens?.map((sub) => <Subitem key={sub.id} item={sub} />)}</SidebarMenuSub>}
    </SidebarMenuSubItem>
  );
}

function Item({ m }: { m: ItemMenu }) {
  if (m.emBreve) {
    const Icone = m.icone;
    return (
      <SidebarMenuItem>
        <span aria-disabled="true" title={`${m.titulo} — Em breve`} className="flex h-8 items-center gap-2 rounded-md px-2 text-sm text-sidebar-foreground/40 group-data-[collapsible=icon]:justify-center">
          <Icone className="h-4 w-4 shrink-0" /><span className="min-w-0 flex-1 truncate group-data-[collapsible=icon]:hidden">{m.titulo}</span>
          <span className="shrink-0 text-[10px] uppercase tracking-wide group-data-[collapsible=icon]:hidden">Em breve</span>
        </span>
      </SidebarMenuItem>
    );
  }
  return <ItemAtivo m={m} />;
}

function ItemAtivo({ m }: { m: ItemMenu }) {
  const { state, isMobile, setOpenMobile } = useSidebar();
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const ativo = pathname.startsWith(m.prefixo);
  const [aberto, setAberto] = useState(ativo);
  useEffect(() => { if (ativo) setAberto(true); }, [ativo]);
  const subs = m.subitens ?? [];
  const Icone = m.icone;
  return (
    <SidebarMenuItem>
      {m.tituloNavega ? <SidebarMenuButton asChild isActive={ativo} tooltip={m.titulo} aria-expanded={aberto}>
        <Link to={m.to} onClick={() => setAberto(true)}>
          <Icone className="h-4 w-4" /><span>{m.titulo}</span>
          <ChevronDown className={`ml-auto h-4 w-4 transition-transform ${aberto ? "" : "-rotate-90"}`} />
        </Link>
      </SidebarMenuButton> : <SidebarMenuButton asChild={!subs.length} isActive={ativo} tooltip={m.titulo} aria-expanded={subs.length ? aberto : undefined} onClick={() => subs.length && setAberto((v) => !v)}>
        {subs.length ? <>
          <Icone className="h-4 w-4" /><span>{m.titulo}</span>
          <ChevronDown className={`ml-auto h-4 w-4 transition-transform ${aberto ? "" : "-rotate-90"}`} />
        </> : <Link to={m.to} onClick={() => { if (isMobile) setOpenMobile(false); }}>
          <Icone className="h-4 w-4" /><span>{m.titulo}</span>
        </Link>}
      </SidebarMenuButton>}
      {subs.length > 0 && aberto && state !== "collapsed" && <SidebarMenuSub>{subs.map((s) => <Subitem key={s.id} item={s} />)}</SidebarMenuSub>}
    </SidebarMenuItem>
  );
}

function Area({ rotulo, itens }: { rotulo: string; itens: ItemMenu[] }) {
  return (
    <SidebarGroup>
      <SidebarGroupLabel className="uppercase tracking-[0.15em]">{rotulo}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>{itens.map((m) => <Item key={m.id} m={m} />)}</SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

export function AppSidebar() {
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <Link to="/" className="flex min-h-10 items-center gap-2 px-2 py-1 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          <span className="font-display text-xl font-bold lowercase text-sidebar-primary group-data-[collapsible=icon]:text-base">butiá</span>
          <span className="min-w-0 text-xs font-semibold uppercase leading-tight tracking-[0.2em] text-sidebar-foreground/70 group-data-[collapsible=icon]:hidden">Gente-Gestão, Legal &amp; Compliance</span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <Area rotulo="Gente-Gestão" itens={MENU_GENTE} />
        <SidebarSeparator />
        <Area rotulo="Legal" itens={MENU_LEGAL} />
        <SidebarSeparator />
        <Area rotulo="Compliance" itens={MENU_COMPLIANCE} />
      </SidebarContent>
    </Sidebar>
  );
}
