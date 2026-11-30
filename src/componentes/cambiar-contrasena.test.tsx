import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mensajes } from '@/mensajes/es';

const updateUser = vi.fn();
vi.mock('@/lib/supabase/cliente', () => ({
  crearClienteSupabase: () => ({ auth: { updateUser } }),
}));

import { CambiarContrasena } from './cambiar-contrasena';

describe('CambiarContrasena', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updateUser.mockResolvedValue({ data: {}, error: null });
  });

  it('tras actualizar muestra confirmación y limpia los campos', async () => {
    render(<CambiarContrasena />);
    const u = userEvent.setup();
    await u.type(screen.getByLabelText(mensajes.auth.contrasenaNueva), 'secreta123');
    await u.type(screen.getByLabelText(mensajes.auth.repetirContrasena), 'secreta123');
    await u.click(screen.getByRole('button', { name: mensajes.ajustes.cambiarContrasena }));
    expect(await screen.findByRole('status')).toHaveTextContent(mensajes.ajustes.contrasenaActualizada);
    expect(updateUser).toHaveBeenCalledWith({ password: 'secreta123' });
    expect(screen.getByLabelText(mensajes.auth.contrasenaNueva)).toHaveValue('');
    expect(screen.getByLabelText(mensajes.auth.repetirContrasena)).toHaveValue('');
  });
});
