import { describe, expect, it, vi } from 'vitest';
import { confirmarEnlace } from './confirmar-enlace';

const ERROR = '/login?error=enlace';
const auth = (error: unknown = null) => ({
  verifyOtp: vi.fn().mockResolvedValue({ error }),
});

describe('confirmarEnlace', () => {
  it('sin token_hash va a error sin llamar a verifyOtp', async () => {
    const a = auth();
    expect(await confirmarEnlace(new URLSearchParams('type=recovery'), a)).toBe(ERROR);
    expect(a.verifyOtp).not.toHaveBeenCalled();
  });
  it('sin type o con type inválido va a error sin llamar a verifyOtp', async () => {
    const a = auth();
    expect(await confirmarEnlace(new URLSearchParams('token_hash=abc'), a)).toBe(ERROR);
    expect(await confirmarEnlace(new URLSearchParams('token_hash=abc&type=otro'), a)).toBe(ERROR);
    expect(a.verifyOtp).not.toHaveBeenCalled();
  });
  it('verifyOtp con error va a error', async () => {
    const a = auth({ message: 'expired' });
    expect(
      await confirmarEnlace(new URLSearchParams('token_hash=abc&type=recovery&next=/x'), a),
    ).toBe(ERROR);
  });
  it('éxito redirige a next y pasa type y token_hash', async () => {
    const a = auth();
    const destino = await confirmarEnlace(
      new URLSearchParams('token_hash=abc&type=recovery&next=/nueva-contrasena'),
      a,
    );
    expect(destino).toBe('/nueva-contrasena');
    expect(a.verifyOtp).toHaveBeenCalledWith({ type: 'recovery', token_hash: 'abc' });
  });
  it('éxito con next externo va a /', async () => {
    const a = auth();
    expect(
      await confirmarEnlace(new URLSearchParams('token_hash=abc&type=signup&next=//evil.com'), a),
    ).toBe('/');
  });
  it('éxito sin next va a /', async () => {
    expect(await confirmarEnlace(new URLSearchParams('token_hash=abc&type=signup'), auth())).toBe('/');
  });
});
