import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mensajes } from '@/mensajes/es';

const updateUser = vi.fn();
vi.mock('@/lib/supabase/cliente', () => ({
  crearClienteSupabase: () => ({ auth: { updateUser } }),
}));

import { FormularioNuevaContrasena } from './formulario-nueva-contrasena';

async function llenar(a: string, b: string) {
  const u = userEvent.setup();
  await u.type(screen.getByLabelText(mensajes.auth.contrasenaNueva), a);
  await u.type(screen.getByLabelText(mensajes.auth.repetirContrasena), b);
  await u.click(screen.getByRole('button', { name: mensajes.auth.guardarContrasena }));
}

describe('FormularioNuevaContrasena', () => {
  const onListo = vi.fn();
  beforeEach(() => {
    vi.clearAllMocks();
    updateUser.mockResolvedValue({ data: {}, error: null });
  });

  it('menos de 8 caracteres: error sin llamar', async () => {
    render(<FormularioNuevaContrasena onListo={onListo} />);
    await llenar('corta', 'corta');
    expect(await screen.findByRole('alert')).toHaveTextContent(mensajes.auth.contrasenaCorta);
    expect(updateUser).not.toHaveBeenCalled();
  });

  it('no coinciden: error sin llamar', async () => {
    render(<FormularioNuevaContrasena onListo={onListo} />);
    await llenar('secreta123', 'secreta124');
    expect(await screen.findByRole('alert')).toHaveTextContent(mensajes.auth.contrasenasNoCoinciden);
    expect(updateUser).not.toHaveBeenCalled();
  });

  it('ok: llama a updateUser y onListo', async () => {
    render(<FormularioNuevaContrasena onListo={onListo} />);
    await llenar('secreta123', 'secreta123');
    await waitFor(() => expect(onListo).toHaveBeenCalled());
    expect(updateUser).toHaveBeenCalledWith({ password: 'secreta123' });
  });

  it('same_password muestra su mensaje', async () => {
    updateUser.mockResolvedValue({ data: {}, error: { code: 'same_password', message: 'x' } });
    render(<FormularioNuevaContrasena onListo={onListo} />);
    await llenar('secreta123', 'secreta123');
    expect(await screen.findByRole('alert')).toHaveTextContent(mensajes.auth.errores.same_password);
    expect(onListo).not.toHaveBeenCalled();
  });

  it('usa textoBoton si se pasa', () => {
    render(<FormularioNuevaContrasena onListo={onListo} textoBoton="Cambiar" />);
    expect(screen.getByRole('button', { name: 'Cambiar' })).toBeInTheDocument();
  });
});
