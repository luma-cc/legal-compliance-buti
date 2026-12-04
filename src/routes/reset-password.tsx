import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { KeyRound } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { AuthPage } from '@/components/auth/AuthPage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export const Route = createFileRoute('/reset-password')({
  ssr: false,
  head: () => ({ meta: [
    { title: 'Redefinir senha | Butiá GG, Legal & Compliance' },
    { name: 'description', content: 'Redefinição segura de senha do Butiá GG, Legal & Compliance.' },
    { property: 'og:title', content: 'Redefinir senha | Butiá GG, Legal & Compliance' },
    { property: 'og:description', content: 'Redefinição segura de senha do Butiá GG, Legal & Compliance.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }, { name: 'robots', content: 'noindex, nofollow' },
  ] }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [valid, setValid] = useState(false);
  const [checking, setChecking] = useState(true);
  useEffect(() => {
    let cancelled = false;
    const hash = new URLSearchParams(window.location.hash.slice(1));
    if (hash.get('type') === 'recovery') sessionStorage.setItem('butia-recovery', 'true');
    async function check() {
      // Auth's URL exchange may clear the hash; the root recovery subscriber retains the event.
      await supabase.auth.getSession();
      const { data } = await supabase.auth.getUser();
      if (!cancelled) { setValid(Boolean(data.user && sessionStorage.getItem('butia-recovery') === 'true')); setChecking(false); }
    }
    void check();
    return () => { cancelled = true; };
  }, []);
  async function submit(event: FormEvent) {
    event.preventDefault(); setError('');
    if (!valid) return;
    if (password !== confirmation) { setError('As senhas não coincidem.'); return; }
    setBusy(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) { setError('Não foi possível redefinir a senha. Verifique os requisitos da senha ou solicite outro link.'); return; }
      sessionStorage.removeItem('butia-recovery');
      await queryClient.cancelQueries(); queryClient.clear();
      await supabase.auth.signOut();
      await navigate({ to: '/auth', search: { redirect: '/', denied: false }, replace: true });
    } catch { setError('Não foi possível redefinir a senha. Tente novamente.'); }
    finally { setBusy(false); }
  }
  return <AuthPage title="Redefinir senha">
    {checking ? <p role="status" className="text-sm text-muted-foreground">Verificando link…</p> : !valid ? <div><p className="text-sm text-muted-foreground">Link inválido ou expirado. Solicite outro link de recuperação.</p><Button asChild variant="link" className="mt-4"><Link to="/auth" search={{ redirect: '/', denied: false }}>Voltar ao login</Link></Button></div> : <form onSubmit={submit} className="space-y-5">
      <div className="space-y-2"><label htmlFor="new-password" className="text-sm font-medium">Nova senha</label><Input id="new-password" type="password" autoComplete="new-password" required maxLength={256} value={password} onChange={e => setPassword(e.target.value)} disabled={busy} /></div>
      <div className="space-y-2"><label htmlFor="confirm-password" className="text-sm font-medium">Confirmar nova senha</label><Input id="confirm-password" type="password" autoComplete="new-password" required maxLength={256} value={confirmation} onChange={e => setConfirmation(e.target.value)} disabled={busy} /></div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="w-full" disabled={busy}><KeyRound />{busy ? 'Aguarde…' : 'Salvar senha'}</Button>
    </form>}
  </AuthPage>;
}
