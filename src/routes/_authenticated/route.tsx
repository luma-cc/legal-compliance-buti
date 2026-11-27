import { createFileRoute, redirect } from '@tanstack/react-router';
import { checkAccess } from '@/lib/auth/access';
import { AuthenticatedFrame } from '@/components/layout/AuthenticatedFrame';

export const Route = createFileRoute('/_authenticated')({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const access = await checkAccess();
    if (access.status !== 'authorized') throw redirect({
      to: '/auth', search: { redirect: location.href, denied: access.status === 'denied' }, replace: true,
    });
    return { user: access.user };
  },
  pendingComponent: () => <div className="p-5 text-sm text-muted-foreground" role="status">Verificando acesso…</div>,
  component: AuthenticatedFrame,
});
