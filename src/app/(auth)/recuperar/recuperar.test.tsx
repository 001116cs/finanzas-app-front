import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mensajes } from '@/mensajes/es';

const resetPasswordForEmail = vi.fn();
vi.mock('@/lib/supabase/cliente', () => ({
  crearClienteSupabase: () => ({ auth: { resetPasswordForEmail } }),
}));

import Recuperar from './page';

async function enviar() {
  const u = userEvent.setup();
  await u.type(screen.getByLabelText(mensajes.auth.correo), 'a@b.com');
  await u.click(screen.getByRole('button', { name: mensajes.auth.enviarEnlace }));
}

describe('Recuperar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });
  });

  it('llama con redirectTo a /auth/confirmar?next=/nueva-contrasena y muestra el mensaje neutro', async () => {
    render(<Recuperar />);
    await enviar();
    expect(await screen.findByText(mensajes.auth.recuperarEnviado)).toBeInTheDocument();
    const [email, opts] = resetPasswordForEmail.mock.calls[0];
    expect(email).toBe('a@b.com');
    expect(opts.redirectTo).toBe(`${window.location.origin}/auth/confirmar?next=/nueva-contrasena`);
  });

  it('muestra el mensaje neutro aunque Supabase diga que el usuario no existe', async () => {
    resetPasswordForEmail.mockResolvedValue({
      data: null,
      error: { code: 'user_not_found', message: 'User not found' },
    });
    render(<Recuperar />);
    await enviar();
    expect(await screen.findByText(mensajes.auth.recuperarEnviado)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('un error de red se muestra', async () => {
    resetPasswordForEmail.mockRejectedValue(new TypeError('Failed to fetch'));
    render(<Recuperar />);
    await enviar();
    expect(await screen.findByRole('alert')).toHaveTextContent(mensajes.errores.red);
    expect(screen.queryByText(mensajes.auth.recuperarEnviado)).toBeNull();
  });

  it('enlace para volver a iniciar sesión', () => {
    render(<Recuperar />);
    expect(screen.getByRole('link', { name: mensajes.auth.volverAIniciarSesion })).toHaveAttribute('href', '/login');
  });
});
