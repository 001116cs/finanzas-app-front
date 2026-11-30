import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mensajes } from '@/mensajes/es';

const push = vi.fn();
const refresh = vi.fn();
let query = '';
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, refresh }),
  useSearchParams: () => new URLSearchParams(query),
}));

const signInWithPassword = vi.fn();
const resend = vi.fn();
vi.mock('@/lib/supabase/cliente', () => ({
  crearClienteSupabase: () => ({ auth: { signInWithPassword, resend } }),
}));

import Login from './page';

async function entrar() {
  const u = userEvent.setup();
  await u.type(screen.getByLabelText(mensajes.auth.correo), 'a@b.com');
  await u.type(screen.getByLabelText(mensajes.auth.contrasena), 'secreta123');
  await u.click(screen.getByRole('button', { name: mensajes.auth.iniciarSesion }));
  return u;
}

describe('Login', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    query = '';
    resend.mockResolvedValue({ data: {}, error: null });
  });

  it('enlaza a /recuperar', () => {
    render(<Login />);
    expect(screen.getByRole('link', { name: mensajes.auth.olvidasteContrasena })).toHaveAttribute('href', '/recuperar');
  });

  it('con email_not_confirmed muestra mensaje y permite reenviar', async () => {
    signInWithPassword.mockResolvedValue({
      data: {},
      error: { code: 'email_not_confirmed', message: 'Email not confirmed' },
    });
    render(<Login />);
    const u = await entrar();
    expect(await screen.findByRole('alert')).toHaveTextContent(mensajes.auth.errores.email_not_confirmed);
    await u.click(screen.getByRole('button', { name: mensajes.auth.reenviarEmailConfirmacion }));
    expect(resend).toHaveBeenCalledWith({
      type: 'signup',
      email: 'a@b.com',
      options: { emailRedirectTo: `${window.location.origin}/auth/confirmar?next=/` },
    });
  });

  it('otros errores no ofrecen reenviar', async () => {
    signInWithPassword.mockResolvedValue({ data: {}, error: { code: 'invalid_credentials', message: 'x' } });
    render(<Login />);
    await entrar();
    await screen.findByRole('alert');
    expect(screen.queryByRole('button', { name: mensajes.auth.reenviarEmailConfirmacion })).toBeNull();
  });

  it('con ?error=enlace muestra el aviso', () => {
    query = 'error=enlace';
    render(<Login />);
    expect(screen.getByText(mensajes.auth.enlaceInvalido)).toBeInTheDocument();
  });

  it('sin el parámetro no muestra el aviso', () => {
    render(<Login />);
    expect(screen.queryByText(mensajes.auth.enlaceInvalido)).toBeNull();
  });
});
