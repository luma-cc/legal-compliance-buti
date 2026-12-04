import { Outlet, useNavigate, useMatches } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { AppSidebar } from './AppSidebar';
import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';

declare module '@tanstack/react-router' {
  interface StaticDataRouteOption { standalonePrint?: boolean }
}

export function AuthenticatedFrame() {
  const imprimirSemMoldura = useMatches({ select: matches => matches.some(m => m.staticData.standalonePrint) });
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function signOut() {
    setBusy(true); setError('');
    await queryClient.cancelQueries();
    queryClient.clear();
    const result = await supabase.auth.signOut();
    if (result.error) { setError('Não foi possível sair. Tente novamente.'); setBusy(false); return; }
    await navigate({ to: '/auth', search: { redirect: '/', denied: false }, replace: true });
  }
  if (imprimirSemMoldura) return <Outlet />;
  return <SidebarProvider><div className="flex min-h-screen w-full">
    <AppSidebar />
    <div className="flex min-w-0 flex-1 flex-col">
      <header className="sticky top-0 z-20 flex h-12 items-center gap-2 border-b bg-background px-2">
        <SidebarTrigger />
        <span className="font-display text-sm font-semibold text-primary">Butiá Gente-Gestão, Legal &amp; Compliance</span>
        <Button variant="ghost" size="sm" className="ml-auto" onClick={signOut} disabled={busy} aria-label="Sair da conta" title="Sair da conta"><LogOut /><span className="hidden sm:inline">Sair</span></Button>
      </header>
      {error && <p role="alert" className="px-5 py-2 text-sm text-destructive">{error}</p>}
      <div className="flex-1"><Outlet /></div>
    </div>
  </div></SidebarProvider>;
}
