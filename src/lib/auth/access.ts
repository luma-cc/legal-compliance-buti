import { supabase } from '@/integrations/supabase/client';

export async function checkAccess() {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return { status: 'signed-out' as const };
  const result = await supabase.rpc('usuario_autorizado');
  if (result.error) throw new Error('Não foi possível verificar sua autorização. Tente novamente.');
  if (result.data !== true) return { status: 'denied' as const };
  return { status: 'authorized' as const, user: data.user };
}

export function safeReturnPath(value: unknown): string {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || /[\\\r\n]/.test(value)) return '/';
  if (value.split(/[?#]/)[0] === '/auth' || value.split(/[?#]/)[0] === '/reset-password') return '/';
  return value;
}
