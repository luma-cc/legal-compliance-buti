import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router';
import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { LogIn, LogOut, ArrowLeft } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { AuthPage } from '@/components/auth/AuthPage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { checkAccess, safeReturnPath } from '@/lib/auth/access';

const emailSchema = z.string().trim().email().max(254);
export const Route = createFileRoute('/auth')({
  ssr: false,
  validateSearch: (search: Record<string, unknown>) => ({ redirect: safeReturnPath(search['redirect']), denied: search['denied'] === true || search['denied'] === 'true' }),
  beforeLoad: async ({ search }) => {
    const access = await checkAccess();
    if (access.status === 'authorized') throw redirect({ href: safeReturnPath(search.redirect), replace: true });
    return { accessStatus: access.status };
  },
  head: () => ({ meta: [
    { title: 'Entrar | Butiá GG, Legal & Compliance' },
    { name: 'description', content: 'Acesso restrito ao Butiá GG, Legal & Compliance.' },
    { property: 'og:title', content: 'Entrar | Butiá GG, Legal & Compliance' },
    { property: 'og:description', content: 'Acesso restrito ao Butiá GG, Legal & Compliance.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }, { name: 'robots', content: 'noindex, nofollow' },
  ] }),
  component: Login,
});

function Login() {
  const { accessStatus } = Route.useRouteContext();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [forgot, setForgot] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [denied, setDenied] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault(); setError(''); setMessage('');
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) { setError('Informe um e-mail válido.'); return; }
    if (!forgot && (!password || password.length > 256)) { setError('Informe sua senha.'); return; }
    setBusy(true);
    try {
      if (forgot) {
        const result = await supabase.auth.resetPasswordForEmail(parsed.data, { redirectTo: `${window.location.origin}/reset-password` });
        if (result.error) { setError('Não foi possível solicitar a recuperação. Tente novamente mais tarde.'); return; }
        setMessage('Se houver uma conta para esse e-mail, você receberá o link para redefinir a senha.');
        return;
      }
      const result = await supabase.auth.signInWithPassword({ email: parsed.data, password });
      if (result.error) { setError('E-mail ou senha inválidos, ou conta ainda não confirmada.'); return; }
      const access = await checkAccess();
      setPassword('');
      if (access.status !== 'authorized') { setDenied(true); return; }
      await navigate({ href: safeReturnPath(search.redirect), replace: true });
    } catch { setError('Não foi possível verificar seu acesso. Tente novamente.'); }
    finally { setBusy(false); }
  }

  async function switchAccount() {
    setBusy(true); setError('');
    await queryClient.cancelQueries(); queryClient.clear();
    const result = await supabase.auth.signOut();
    if (result.error) { setError('Não foi possível sair. Tente novamente.'); setBusy(false); return; }
    setDenied(false);
    await navigate({ to: '/auth', search: { redirect: search.redirect, denied: false }, replace: true });
    setBusy(false);
  }

  if (denied || accessStatus === 'denied') return <AuthPage title="Acesso não autorizado">
    <p className="text-sm text-muted-foreground">Sua conta não está na lista de usuários autorizados.</p>
    {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
    <Button className="mt-6 w-full" onClick={switchAccount} disabled={busy}><LogOut />Sair e usar outra conta</Button>
  </AuthPage>;

  return <AuthPage title={forgot ? 'Recuperar senha' : 'Entrar'}>
    <form onSubmit={submit} className="space-y-5">
      <div className="space-y-2"><label htmlFor="email" className="text-sm font-medium">E-mail</label><Input id="email" type="email" autoComplete="email" maxLength={254} required value={email} onChange={event => setEmail(event.target.value)} disabled={busy} /></div>
      {!forgot && <div className="space-y-2"><label htmlFor="password" className="text-sm font-medium">Senha</label><Input id="password" type="password" autoComplete="current-password" maxLength={256} required value={password} onChange={event => setPassword(event.target.value)} disabled={busy} /></div>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
      <Button type="submit" className="w-full" disabled={busy}><LogIn />{busy ? 'Aguarde…' : forgot ? 'Enviar link' : 'Entrar'}</Button>
      <Button type="button" variant="link" className="w-full" disabled={busy} onClick={() => { setForgot(!forgot); setError(''); setMessage(''); }}>{forgot && <ArrowLeft />}{forgot ? 'Voltar ao login' : 'Esqueci minha senha'}</Button>
    </form>
  </AuthPage>;
}
