import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ getUser: vi.fn(), rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { getUser: api.getUser }, rpc: api.rpc } }));
import { checkAccess, safeReturnPath } from '@/lib/auth/access';

beforeEach(() => { vi.resetAllMocks(); });
describe('Authorized access', () => {
  it('denies access without a verified account', async () => {
    api.getUser.mockResolvedValue({ data: { user: null }, error: null });
    expect(await checkAccess()).toEqual({ status: 'signed-out' });
    expect(api.rpc).not.toHaveBeenCalled();
  });
  it('denies signed-in users absent from usuarios_autorizados', async () => {
    api.getUser.mockResolvedValue({ data: { user: { id: 'unauthorized' } }, error: null });
    api.rpc.mockResolvedValue({ data: false, error: null });
    expect(await checkAccess()).toEqual({ status: 'denied' });
    expect(api.rpc).toHaveBeenCalledWith('usuario_autorizado');
  });
  it('allows access only after the database confirms authorization', async () => {
    const user = { id: 'authorized', email: 'luanamarques@butiainvestimentos.com.br' };
    api.getUser.mockResolvedValue({ data: { user }, error: null });
    api.rpc.mockResolvedValue({ data: true, error: null });
    expect(await checkAccess()).toEqual({ status: 'authorized', user });
  });
  it('fails closed when authorization cannot be checked', async () => {
    api.getUser.mockResolvedValue({ data: { user: { id: 'user' } }, error: null });
    api.rpc.mockResolvedValue({ data: null, error: { message: 'offline' } });
    await expect(checkAccess()).rejects.toThrow('Não foi possível verificar sua autorização');
  });
});
describe('Login return destination', () => {
  it.each(['https://external.example', '//external.example', '/\\external.example', '/auth', '/reset-password'])('rejects unsafe or looping target %s', value => {
    expect(safeReturnPath(value)).toBe('/legal/visao-geral/painel');
  });
  it('preserves an internal Legal destination', () => {
    expect(safeReturnPath('/legal/contratos/mfo/clientes')).toBe('/legal/contratos/mfo/clientes');
  });
});