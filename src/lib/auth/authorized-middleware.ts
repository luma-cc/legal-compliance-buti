import { createMiddleware } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

// Use this middleware, not authentication alone, for all private server functions.
export const requireAuthorizedUser = createMiddleware({ type: 'function' })
  .middleware([requireSupabaseAuth])
  .server(async ({ next, context }) => {
    const { data, error } = await context.supabase.rpc('usuario_autorizado');
    if (error || data !== true) throw new Response('Acesso não autorizado', { status: 403 });
    return next();
  });
